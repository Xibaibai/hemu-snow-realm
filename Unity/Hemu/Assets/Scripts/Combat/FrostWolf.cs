using UnityEngine;

namespace Hemu
{
    public sealed partial class HemuCombat
    {
        sealed class FrostWolf
        {
            public const float Radius = .65f;
            const float MaxHealth = 460;
            const int Windup = 58, AttackTicks = 96, DeathTicks = 102;
            readonly Vector3 den;
            readonly ActorMotion motion;
            readonly float turnSide;
            Vector3 push, target;
            Move action;
            float hp = MaxHealth;
            int elapsed, reload, frozen, returnTicks, detour;
            bool returning;

            public Transform Root { get; }
            public int Bit { get; }
            public bool Alive => hp > 0;
            public bool Pursuing { get; private set; }
            public bool Targetable => Alive && !returning;
            public Vector3 Chest => Root.position + Vector3.up * .91f;
            public EnemyView View => new EnemyView {
                Root = Root, Health01 = hp / MaxHealth, Target = target,
                Warning01 = action == Move.Attack && elapsed < Windup ? elapsed / (float)Windup : -1
            };

            public FrostWolf(Transform root, Vector3 den, int bit)
            {
                Root = root;
                Bit = bit;
                this.den = den;
                motion = new ActorMotion(root, false);
                turnSide = bit == 2 ? -1 : 1;
            }

            public void Reset(HemuCombat game)
            {
                if (!Alive)
                {
                    Root.gameObject.SetActive(false);
                    return;
                }
                Root.SetPositionAndRotation(game.Ground(den), Quaternion.Euler(0, 180, 0));
                hp = MaxHealth;
                Pursuing = returning = false;
                reload = 28;
                frozen = detour = 0;
                push = Vector3.zero;
                Enter(Move.Idle);
                motion.Reset();
            }

            public void Dispose()
            {
                motion.Dispose();
                if (!Root) return;
                Root.gameObject.SetActive(false);
                Destroy(Root.gameObject);
            }

            void Enter(Move move)
            {
                action = move;
                elapsed = 0;
            }

            public void Hit(float damage, Vector3 force, bool heavy, bool freeze)
            {
                hp = Mathf.Max(0, hp - damage);
                push = force;
                Pursuing = true;
                if (!Alive)
                {
                    frozen = 0;
                    Enter(Move.Dead);
                    return;
                }
                // The committed part of a pounce resists light slashes.
                if (freeze || heavy || action != Move.Attack) Enter(Move.Hurt);
                if (freeze) frozen = 258;
            }

            public void Think(HemuCombat game)
            {
                if (!Root.gameObject.activeSelf) return;
                if (!Alive)
                {
                    if (++elapsed >= DeathTicks) Root.gameObject.SetActive(false);
                    else motion.Advance(Move.Dead, elapsed / (float)DeathTicks, 0);
                    return;
                }
                Root.position = game.Ground(Root.position);
                if (frozen > 0)
                {
                    // Settle into a single braced pose, then hold until thaw.
                    if (frozen > 250) motion.Advance(Move.Hurt, .4f, 0);
                    if (--frozen == 0) elapsed = 7;
                    return;
                }

                var before = Root.position;
                if (push.sqrMagnitude > .0025f)
                {
                    Root.position = Arena.Slide(Root.position, push * Dt, Radius, 1.46f);
                    push *= Mathf.Exp(-11 * Dt);
                }
                Decide(game);
                Root.position = game.Ground(Root.position);
                float speed = Arena.Flat(Root.position - before).magnitude / Dt;
                float phase = action == Move.Attack ? elapsed / (float)AttackTicks : elapsed / 18f;
                motion.Advance(action, phase, speed);
            }

            void Decide(HemuCombat game)
            {
                var delta = Arena.Flat(game.Hero.position - Root.position);
                float distance = delta.magnitude;
                float home = Arena.Flat(den - Root.position).magnitude;
                if (Pursuing && (game.IsDead || distance > 22 || home > 26))
                {
                    Pursuing = false;
                    returning = true;
                    returnTicks = Mathf.CeilToInt((home / 7 + 1.5f) * 120);
                    Enter(Move.Idle);
                }
                if (returning)
                {
                    // A fresh wall fragment can seal the path to the den.
                    // Bound the return so an unreachable wolf cannot block victory.
                    if (home < .15f || --returnTicks == 0) Reset(game);
                    else Walk(den, 7);
                    return;
                }
                if (!Pursuing && distance <= 13 && !game.IsDead) Pursuing = true;
                if (!Pursuing) return;
                if (reload > 0) --reload;

                if (action == Move.Attack)
                {
                    ++elapsed;
                    Face(Arena.Flat(target - Root.position));
                    if (elapsed == Windup) game.Bite(this, target);
                    if (elapsed >= AttackTicks) Enter(Move.Idle);
                    return;
                }
                if (action == Move.Hurt)
                {
                    if (++elapsed < 18) return;
                    Enter(Move.Idle);
                }
                if (distance <= 2 && reload == 0)
                {
                    Face(delta);
                    target = game.Ground(game.Hero.position);
                    reload = AttackTicks + 77;
                    Enter(Move.Attack);
                }
                else if (distance > 1.7f) Walk(game.Hero.position, Mathf.Min(5.4f, (distance - 1.7f) / Dt));
                else Face(delta);
            }

            void Face(Vector3 direction)
            {
                if (direction.sqrMagnitude < .0001f) return;
                Root.rotation = Quaternion.RotateTowards(Root.rotation, Quaternion.LookRotation(direction), 690 * Dt);
            }

            void Walk(Vector3 goal, float speed)
            {
                var direction = Arena.Flat(goal - Root.position).normalized;
                float stride = speed * Dt;
                if (detour > 0)
                {
                    --detour;
                    direction = Quaternion.Euler(0, 67 * turnSide, 0) * direction;
                }
                var next = Arena.Slide(Root.position, direction * stride, Radius, 1.46f);
                if ((next - Root.position).sqrMagnitude < stride * stride * .09f && detour == 0)
                    detour = 55;
                Face(direction);
                Root.position = next;
            }

            public void Separate(HemuCombat game, Vector3 other, float radius, float amount)
            {
                if (frozen > 0) return;
                var delta = Arena.Flat(Root.position - other);
                float distance = delta.magnitude;
                float overlap = Radius + radius - distance;
                if (overlap <= 0) return;
                var away = distance < .001f ? Vector3.right : delta / distance;
                Root.position = game.Ground(Arena.Slide(Root.position, away * (overlap * amount), Radius, 1.46f));
            }

            public void Sample()
            {
                if (Root.gameObject.activeSelf) motion.Sample();
            }
        }
    }
}
