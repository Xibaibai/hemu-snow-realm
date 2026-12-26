using System;
using System.Collections.Generic;
using UnityEngine;

namespace Hemu
{
    public struct EnemyView
    {
        public Transform Root;
        public float Health01;
        public float Warning01;
        public Vector3 Target;
    }

    /// <summary>The game loop calls Tick once per rendered, unpaused frame.</summary>
    [DisallowMultipleComponent]
    public sealed partial class HemuCombat : MonoBehaviour
    {
        const float Dt = CombatClock.Delta;
        const float HeroRadius = .4f;
        static readonly Vector3[] Den = {
            new Vector3(0, 0, 10), new Vector3(-3, 0, 24), new Vector3(3, 0, 36)
        };

        public Transform Hero { get; private set; }
        public float HP { get; private set; }
        public float MaxHP => 1200;
        public float MP => actions?.Mana ?? MaxMP;
        public float MaxMP => HeroTimeline.MaxMana;
        public int DefeatedMask { get; private set; }
        public int Combo { get; private set; }
        public bool IsDead => HP <= 0;
        public bool Victory => DefeatedMask == 7;
        public float ClockSeconds => simulationTick / 120f;
        public event Action<string, Vector3, Vector3, float> Feedback;

        public IEnumerable<EnemyView> Enemies
        {
            get
            {
                foreach (var wolf in pack)
                    if (wolf.Alive) yield return wolf.View;
            }
        }

        public float Cooldown(string key) => key switch
        {
            "ice" => actions?.Remaining(Move.Ice) ?? 0,
            "fire" => actions?.Remaining(Move.Fire) ?? 0,
            "storm" => actions?.Remaining(Move.Storm) ?? 0,
            "dash" => actions?.Remaining(Move.Dash) ?? 0,
            _ => 0
        };

        readonly List<FrostWolf> pack = new List<FrostWolf>(3);
        HemuDestruction terrain;
        HeroTimeline actions;
        CombatClock clock;
        ActorMotion motion;
        HeroPose pose;
        Vector3 velocity, facing, recoil;
        float verticalSpeed, lunge;
        int comboWindow, rest, airTicks, jumpBuffer;
        bool ignoreAttack;
        long simulationTick;

        public void Begin(int defeatedMask)
        {
            DisposeActors();
            terrain = GetComponent<HemuDestruction>();
            var heroAsset = Resources.Load<GameObject>("Actors/Hero");
            var wolfAsset = Resources.Load<GameObject>("Actors/Wolf");
            if (!terrain || !heroAsset || !wolfAsset)
                throw new InvalidOperationException("Combat requires HemuDestruction and the Hero and Wolf prefabs.");

            DefeatedMask = defeatedMask & 7;
            simulationTick = 0;
            Hero = Instantiate(heroAsset, transform).transform;
            motion = new ActorMotion(Hero, true);
            pose = new HeroPose(Hero, terrain);
            for (int i = 0; i < Den.Length; ++i)
            {
                if ((DefeatedMask & (1 << i)) != 0) continue;
                var root = Instantiate(wolfAsset, transform).transform;
                pack.Add(new FrostWolf(root, Ground(Den[i]), 1 << i));
            }
            ResetFight(0);
        }

        public void Revive()
        {
            if (Hero) ResetFight(240);
        }

        void ResetFight(int protection)
        {
            clock = new CombatClock();
            actions = new HeroTimeline(protection);
            HP = MaxHP;
            Combo = comboWindow = rest = airTicks = 0;
            velocity = recoil = Vector3.zero;
            facing = Vector3.forward;
            lunge = verticalSpeed = 0;
            pulses.Clear();
            ReleaseInput();
            Hero.SetPositionAndRotation(Ground(Vector3.zero), Quaternion.identity);
            motion.Reset();
            pose.Reset();
            foreach (var wolf in pack) wolf.Reset(this);
        }

        public void ReleaseInput()
        {
            actions?.ClearInput();
            jumpBuffer = 0;
            ignoreAttack = Input.GetMouseButton(0) || Input.GetKey(KeyCode.J);
        }

        void DisposeActors()
        {
            motion?.Dispose();
            motion = null;
            if (Hero)
            {
                Hero.gameObject.SetActive(false);
                Destroy(Hero.gameObject);
            }
            foreach (var wolf in pack) wolf.Dispose();
            pack.Clear();
        }

        void OnDestroy() => DisposeActors();

        public void Tick(float dt, float yaw)
        {
            if (!Hero || !(dt > 0)) return;
            var camera = Quaternion.Euler(0, yaw, 0);
            Vector3 aim = camera * Vector3.forward;
            Vector3 move = camera * new Vector3(
                Axis(KeyCode.D, KeyCode.A), 0, Axis(KeyCode.W, KeyCode.S)).normalized;
            bool held = Input.GetMouseButton(0) || Input.GetKey(KeyCode.J);
            if (!held) ignoreAttack = false;
            if (!IsDead)
            {
                if (!ignoreAttack && (Input.GetMouseButtonDown(0) || Input.GetKeyDown(KeyCode.J)))
                    actions.Queue(Move.Slash1);
                if (Input.GetKeyDown(KeyCode.Q)) actions.Queue(Move.Ice);
                if (Input.GetKeyDown(KeyCode.E)) actions.Queue(Move.Fire);
                if (Input.GetKeyDown(KeyCode.R)) actions.Queue(Move.Storm);
                if (Input.GetKeyDown(KeyCode.LeftShift) || Input.GetKeyDown(KeyCode.RightShift))
                    actions.Queue(Move.Dash);
                if (Input.GetKeyDown(KeyCode.Space)) jumpBuffer = 17;
            }

            clock.Accumulate(dt);
            int steps = 0;
            while (clock.Consume())
            {
                ++steps;
                Step(move, aim, held && !ignoreAttack);
            }
            if (steps == 0) return;

            // Sample only the final pose for the frame. All blend weights, stride
            // phases and timers above still reflect every completed simulation tick.
            pose.Restore();
            motion.Sample();
            pose.Apply(steps * Dt, airTicks == 0, actions.Action, motion.Stride, motion.RunWeight);
            foreach (var wolf in pack) wolf.Sample();
        }

        static int Axis(KeyCode positive, KeyCode negative) =>
            (Input.GetKey(positive) ? 1 : 0) - (Input.GetKey(negative) ? 1 : 0);

        void Step(Vector3 move, Vector3 aim, bool held)
        {
            ++simulationTick;
            if (comboWindow > 0 && --comboWindow == 0) Combo = 0;
            actions.Advance(held);
            if (!IsDead)
            {
                if (actions.Started) StartAction(move, aim);
                MoveHero(move);
                if (actions.Contact) Slash();
                UpdatePulses();
            }

            bool fighting = false;
            for (int i = 0; i < pack.Count; ++i)
            {
                var wolf = pack[i];
                wolf.Think(this);
                if (!wolf.Alive) continue;
                fighting |= wolf.Pursuing;
                if (actions.Action != Move.Dash && airTicks == 0)
                    wolf.Separate(this, Hero.position, HeroRadius, 1);
                for (int j = 0; j < i; ++j)
                {
                    if (!pack[j].Alive) continue;
                    wolf.Separate(this, pack[j].Root.position, FrostWolf.Radius, .5f);
                    pack[j].Separate(this, wolf.Root.position, FrostWolf.Radius, 1);
                }
            }

            if (IsDead) motion.Advance(Move.Dead, actions.Phase, 0);
            else
            {
                rest = fighting ? 0 : rest + 1;
                if (rest > 240) HP = Mathf.Min(MaxHP, HP + 65 * Dt);
                actions.Restore((fighting ? 8 : 30) * Dt);
            }
        }

        void MoveHero(Vector3 move)
        {
            var action = actions.Action;
            if (jumpBuffer > 0)
            {
                --jumpBuffer;
                if (airTicks == 0 && action != Move.Dash && action != Move.Hurt)
                {
                    jumpBuffer = 0;
                    verticalSpeed = 9;
                    Emit("jump", Hero.position, Hero.forward);
                }
            }

            Vector3 before = Hero.position;
            if (action == Move.Idle && move.sqrMagnitude > .01f) facing = move;
            float turnSpeed = action == Move.Idle ? 840 : 1620;
            Hero.rotation = Quaternion.RotateTowards(Hero.rotation, Quaternion.LookRotation(facing), turnSpeed * Dt);

            float control = action switch
            {
                Move.Idle => 1, Move.Dash => 0, Move.Hurt => .12f,
                _ => action.IsSlash() ? .5f : .32f
            };
            velocity = Vector3.MoveTowards(velocity, move * (8 * control), (airTicks > 0 ? 38 : 92) * Dt);
            if (action == Move.Dash) velocity = Vector3.zero;
            Vector3 offset = (velocity + recoil) * Dt;
            if (action == Move.Dash) offset += facing * (5 * actions.Travel);
            if (action.IsSlash()) offset += facing * (lunge * actions.Travel);
            recoil *= Mathf.Exp(-14 * Dt);

            Vector3 next = Arena.Slide(before, offset, HeroRadius, 1.78f);
            float floor = terrain.Height(next);
            if (verticalSpeed > 0 || airTicks > 0 || next.y - floor > .35f)
            {
                ++airTicks;
                next.y += (verticalSpeed - 12.5f * Dt) * Dt;
                verticalSpeed -= 25 * Dt;
                if (next.y <= floor)
                {
                    next.y = floor;
                    airTicks = 0;
                    verticalSpeed = 0;
                    Emit("land", next, Hero.forward);
                    terrain.Footprint(next, Hero.forward);
                }
            }
            else next.y = floor;
            Hero.position = next;
            Vector3 actual = Arena.Flat(next - before) / Dt;
            bool jumping = airTicks > 0 && action == Move.Idle;
            motion.Advance(jumping ? Move.Jump : action, jumping ? airTicks / 86.4f : actions.Phase,
                actual.magnitude);
            pose.Advance(actual, motion.Stride, motion.RunWeight, action == Move.Idle);
        }

        Vector3 Ground(Vector3 at)
        {
            at.y = terrain.Height(at);
            return at;
        }

        void Emit(string kind, Vector3 at, Vector3 direction, float intensity = 1) =>
            Feedback?.Invoke(kind, at, direction, intensity);
    }
}
