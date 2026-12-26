using System;
using UnityEngine;
using UnityEngine.Animations;
using UnityEngine.Playables;

namespace Hemu
{
    /// <summary>
    /// Manually sample the prefab's Generic clips. The mixer has no independent
    /// playhead, so pausing, freezing and changing frame rate preserve contacts.
    /// </summary>
    internal sealed class ActorMotion : IDisposable
    {
        const float Dt = CombatClock.Delta;
        readonly bool hero;
        readonly Track[] tracks;
        PlayableGraph graph;
        AnimationMixerPlayable mixer;
        float locomotion;

        struct Track
        {
            public AnimationClipPlayable Clip;
            public Move Move;
            public float Length, Weight, Phase;
        }

        public float RunWeight { get; private set; }
        public float Stride { get; private set; }

        public ActorMotion(Transform root, bool hero)
        {
            this.hero = hero;
            var animator = root.GetComponent<Animator>();
            if (!animator || !animator.runtimeAnimatorController)
                throw new InvalidOperationException($"Missing controller for {root.name}");
            var clips = animator.runtimeAnimatorController.animationClips;
            animator.applyRootMotion = false;
            animator.cullingMode = AnimatorCullingMode.AlwaysAnimate;
            animator.runtimeAnimatorController = null;
            tracks = new Track[clips.Length];
            graph = PlayableGraph.Create(root.name);
            graph.SetTimeUpdateMode(DirectorUpdateMode.Manual);
            mixer = AnimationMixerPlayable.Create(graph, tracks.Length);
            var output = AnimationPlayableOutput.Create(graph, "Combat", animator);
            output.SetSourcePlayable(mixer);
            for (int i = 0; i < tracks.Length; ++i)
            {
                var clip = clips[i];
                if (!Enum.TryParse(clip.name, true, out Move move) || clip.legacy || clip.length <= 0)
                {
                    graph.Destroy();
                    throw new InvalidOperationException($"Invalid Generic clip {clip.name} on {root.name}");
                }
                var input = AnimationClipPlayable.Create(graph, clip);
                input.SetSpeed(0);
                graph.Connect(input, 0, mixer, i);
                tracks[i] = new Track { Clip = input, Move = move, Length = clip.length };
            }
            graph.Play();
        }

        public void Reset()
        {
            Stride = RunWeight = locomotion = 0;
            for (int i = 0; i < tracks.Length; ++i)
            {
                tracks[i].Weight = tracks[i].Move == Move.Idle ? 1 : 0;
                tracks[i].Phase = 0;
            }
            Sample();
        }

        public void Advance(Move action, float phase, float speed)
        {
            bool free = action == Move.Idle;
            float gait = free ? Mathf.Clamp01(speed / (hero ? 6 : 4)) : 0;
            locomotion = Mathf.Lerp(locomotion, gait, 1 - Mathf.Exp(-16 * Dt));
            float cadence = hero ? Mathf.Min(speed, 9) * .32f : 4 * Mathf.Sqrt(Mathf.Min(speed, 7)) / (2 * Mathf.PI);
            if (free) Stride = Mathf.Repeat(Stride + cadence * Dt, 1);

            float blend = 1 - Mathf.Exp(-(free ? 20 : hero ? 43 : 28) * Dt);
            for (int i = 0; i < tracks.Length; ++i)
            {
                ref Track track = ref tracks[i];
                Move key = track.Move;
                float desired = key == action ? 1 : 0;
                if (free && key == Move.Idle) desired = 1 - locomotion;
                if (free && key == Move.Run) desired = locomotion;
                track.Weight = Mathf.Lerp(track.Weight, desired, blend);
                if (key == Move.Idle)
                    track.Phase = Mathf.Repeat(track.Phase + Dt / track.Length, 1);
                else if (key == Move.Run)
                {
                    // The hero's planted boot moves backwards only when sampling
                    // this particular clip in reverse. Wolf contacts run forward.
                    track.Phase = hero ? Mathf.Repeat(1 - Stride, 1) : Stride;
                    RunWeight = track.Weight;
                }
                else if (key == action) track.Phase = Mathf.Clamp01(phase) * (key.IsSpell() ? .69f : 1);
                else if (track.Weight > .0001f)
                    track.Phase = Mathf.Min(1, track.Phase + Dt * (key.IsSpell() ? .31f / .27f : 1 / track.Length));
            }
        }

        public void Sample()
        {
            for (int i = 0; i < tracks.Length; ++i)
            {
                ref Track track = ref tracks[i];
                float weight = track.Weight < .0001f ? 0 : track.Weight;
                mixer.SetInputWeight(i, weight);
                if (weight > 0) track.Clip.SetTime(track.Phase * track.Length);
            }
            graph.Evaluate(0);
        }

        public void Dispose()
        {
            if (graph.IsValid()) graph.Destroy();
        }
    }
}
