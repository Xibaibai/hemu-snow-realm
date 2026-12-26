using System;
using UnityEngine;

namespace Hemu
{
    /// <summary>Post-animation corrections for the Generic rig's explicit bone chains.</summary>
    internal sealed class HeroPose
    {
        const float Dt = CombatClock.Delta;
        readonly Transform root, spine;
        readonly HemuDestruction ground;
        readonly Leg[] legs;
        readonly Transform[] driven;
        readonly Quaternion[] sampled;
        readonly Spring[] cloth;
        Vector3 previousForward;
        float lean, side, turn, speed;
        bool saved;

        sealed class Spring
        {
            public readonly Transform Bone;
            public float Pitch, Roll;
            float pitchSpeed, rollSpeed;
            public Spring(Transform bone) => Bone = bone;

            public void Clear() => Pitch = Roll = pitchSpeed = rollSpeed = 0;

            public void Follow(float pitch, float roll)
            {
                pitchSpeed += (64 * (pitch - Pitch) - 12 * pitchSpeed) * Dt;
                rollSpeed += (64 * (roll - Roll) - 12 * rollSpeed) * Dt;
                Pitch += pitchSpeed * Dt;
                Roll += rollSpeed * Dt;
            }
        }

        sealed class Leg
        {
            public readonly Transform Thigh, Knee, Foot;
            public Vector3 Anchor;
            public bool Planted, Released;
            public float Weight;

            public Leg(Transform thigh, Transform knee, Transform foot)
            {
                Thigh = thigh;
                Knee = knee;
                Foot = foot;
            }

            public void Clear()
            {
                Planted = Released = false;
                Weight = 0;
            }
        }

        public HeroPose(Transform root, HemuDestruction ground)
        {
            this.root = root;
            this.ground = ground;
            var bones = root.GetComponentsInChildren<Transform>(true);
            Transform Bone(string name)
            {
                foreach (var bone in bones)
                    if (bone.name == name) return bone;
                throw new InvalidOperationException($"Hero rig is missing {name}");
            }
            Leg Chain(string suffix) => new Leg(Bone("thigh" + suffix), Bone("calf" + suffix), Bone("foot" + suffix));
            legs = new[] { Chain("L"), Chain("R") };
            spine = Bone("spine");
            cloth = new[] {
                new Spring(Bone("locks")), new Spring(Bone("tips")),
                new Spring(Bone("silkL")), new Spring(Bone("silkR"))
            };
            driven = new[] {
                spine, legs[0].Thigh, legs[0].Knee, legs[0].Foot,
                legs[1].Thigh, legs[1].Knee, legs[1].Foot,
                cloth[0].Bone, cloth[1].Bone, cloth[2].Bone, cloth[3].Bone
            };
            sampled = new Quaternion[driven.Length];
        }

        public void Reset()
        {
            lean = side = turn = speed = 0;
            previousForward = root.forward;
            saved = false;
            foreach (var spring in cloth) spring.Clear();
            foreach (var leg in legs) leg.Clear();
        }

        // Some channels can remain constant across adjacent samples. Undo our
        // additive layer even when Unity omits the corresponding property write.
        public void Restore()
        {
            if (!saved) return;
            for (int i = 0; i < driven.Length; ++i) driven[i].localRotation = sampled[i];
        }

        public void Advance(Vector3 velocity, float stride, float run, bool free)
        {
            speed = velocity.magnitude;
            float yawRate = Vector3.SignedAngle(previousForward, root.forward, Vector3.up) / Dt;
            previousForward = root.forward;
            float lateral = Vector3.Dot(velocity, root.right) / 8;
            turn = Mathf.Lerp(turn, Mathf.Clamp(yawRate / 300, -1, 1), 1 - Mathf.Exp(-9 * Dt));
            side = Mathf.Lerp(side, Mathf.Clamp(lateral, -1, 1), 1 - Mathf.Exp(-12 * Dt));
            lean = Mathf.Lerp(lean, free ? -8 * turn - 4 * side : 0, 1 - Mathf.Exp(-12 * Dt));

            float wave = Mathf.Sin(stride * 2 * Mathf.PI) * run;
            cloth[0].Follow(-5.7f * run + wave, -6 * turn - 2 * side);
            cloth[1].Follow(.65f * cloth[0].Pitch, .7f * cloth[0].Roll);
            cloth[2].Follow(-7.5f * run + 2 * wave, -7 * turn + 2 * side);
            cloth[3].Follow(-7.5f * run - 2 * wave, -7 * turn - 2 * side);
        }

        public void Apply(float dt, bool grounded, Move action, float stride, float run)
        {
            for (int i = 0; i < driven.Length; ++i) sampled[i] = driven[i].localRotation;
            saved = true;
            if (!grounded || action == Move.Dead || action == Move.Dash)
            {
                foreach (var leg in legs) leg.Clear();
                return;
            }
            spine.rotation = Quaternion.AngleAxis(lean, root.forward) * spine.rotation;
            foreach (var spring in cloth)
                spring.Bone.rotation = Quaternion.AngleAxis(spring.Pitch, root.right) *
                    Quaternion.AngleAxis(spring.Roll, root.forward) * spring.Bone.rotation;

            foreach (var leg in legs) Plant(leg, dt, action == Move.Idle);
        }

        void Plant(Leg leg, float dt, bool lockAllowed)
        {
            Vector3 goal = leg.Foot.position;
            float floor = ground.Height(goal);
            goal.y += Mathf.Clamp(floor - root.position.y, -.14f, .14f);
            float clearance = goal.y - floor;
            if (clearance > .23f || (speed < .1f && leg.Weight < .01f))
                leg.Released = false;
            if (clearance > .23f || !lockAllowed) leg.Planted = false;
            if (lockAllowed && !leg.Planted && !leg.Released && clearance < .165f && leg.Weight < .08f)
            {
                leg.Anchor = new Vector3(goal.x, floor, goal.z);
                leg.Planted = true;
                if (speed > .6f) ground.Footprint(leg.Anchor, root.forward);
            }
            // Release once per stance when a sudden turn would overextend a leg.
            if (leg.Planted && Arena.Flat(goal - leg.Anchor).sqrMagnitude > .36f * .36f)
            {
                leg.Planted = false;
                leg.Released = true;
            }
            float contact = Mathf.SmoothStep(0, 1, (.23f - clearance) / .07f);
            leg.Weight = Mathf.Lerp(leg.Weight, leg.Planted ? contact : 0,
                1 - Mathf.Exp(-(leg.Planted ? 32 : 25) * dt));
            if (leg.Weight > .001f)
            {
                var anchor = leg.Anchor;
                anchor.y = ground.Height(anchor) + .123f;
                goal = Vector3.Lerp(goal, anchor, leg.Weight);
            }

            var footRotation = leg.Foot.rotation;
            SolveKnee(leg, goal);
            if (contact > 0)
            {
                var x = Vector3.right * .12f;
                var z = Vector3.forward * .12f;
                Vector3 normal = new Vector3(ground.Height(goal - x) - ground.Height(goal + x), .24f,
                    ground.Height(goal - z) - ground.Height(goal + z)).normalized;
                var tilt = Quaternion.FromToRotation(Vector3.up, normal);
                footRotation = Quaternion.RotateTowards(Quaternion.identity, tilt, 24 * contact) * footRotation;
            }
            leg.Foot.rotation = footRotation;
        }

        static void SolveKnee(Leg leg, Vector3 goal)
        {
            Vector3 hip = leg.Thigh.position, knee = leg.Knee.position, ankle = leg.Foot.position;
            float upper = (knee - hip).magnitude, lower = (ankle - knee).magnitude;
            if (upper < .1f || lower < .1f) return;
            var axis = (goal - hip).normalized;
            var pole = Vector3.ProjectOnPlane(knee - hip, axis).normalized;
            if (pole.sqrMagnitude < .01f || axis.sqrMagnitude < .01f) return;
            float distance = Mathf.Clamp((goal - hip).magnitude, Mathf.Abs(upper - lower) + .001f, upper + lower - .001f);
            float along = (upper * upper - lower * lower + distance * distance) / (2 * distance);
            var bend = axis * along + pole * Mathf.Sqrt(Mathf.Max(0, upper * upper - along * along));
            leg.Thigh.rotation = Quaternion.FromToRotation(knee - hip, bend) * leg.Thigh.rotation;
            var end = hip + axis * distance;
            var pivot = leg.Knee.position;
            leg.Knee.rotation = Quaternion.FromToRotation(leg.Foot.position - pivot, end - pivot) * leg.Knee.rotation;
        }
    }
}
