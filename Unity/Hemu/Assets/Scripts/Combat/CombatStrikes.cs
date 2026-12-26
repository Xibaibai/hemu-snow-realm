using System.Collections.Generic;
using UnityEngine;

namespace Hemu
{
    public sealed partial class HemuCombat
    {
        sealed class Pulse
        {
            public Move Spell;
            public Vector3 Center, Direction;
            public bool Wall;
            public int Remaining, Delay;
        }

        readonly List<Pulse> pulses = new List<Pulse>(3);
        Vector3 Chest => Hero.position + Vector3.up * 1.15f;

        FrostWolf Target(Vector3 aim, bool melee)
        {
            FrostWolf best = null;
            float score = float.MaxValue;
            foreach (var wolf in pack)
            {
                if (!wolf.Targetable) continue;
                Vector3 delta = Arena.Flat(wolf.Root.position - Hero.position);
                float distance = delta.magnitude;
                float dot = Vector3.Dot(aim, delta.normalized);
                if (distance < .01f || (melee ? distance > 6 : distance > 19 || dot < .32f)) continue;
                float cost = distance + (1 - dot) * (melee ? 1.5f : 10);
                if (cost >= score || Arena.Blocked(Chest, wolf.Chest, out _)) continue;
                best = wolf;
                score = cost;
            }
            return best;
        }

        void StartAction(Vector3 move, Vector3 aim)
        {
            var action = actions.Action;
            if (action == Move.Dash)
            {
                facing = move.sqrMagnitude > .01f ? move : aim;
                Emit("dash", Hero.position, facing);
                return;
            }
            var target = Target(aim, action.IsSlash());
            Vector3 delta = target == null ? aim * 8 : Arena.Flat(target.Root.position - Hero.position);
            facing = delta.normalized;
            if (action.IsSlash())
            {
                lunge = target == null ? .8f : Mathf.Clamp(delta.magnitude - 1.8f, 0, 1.55f);
                Emit(action.Name(), Hero.position, facing, action == Move.Slash3 ? 1.5f : 1);
                return;
            }
            Vector3 at = Ground(Arena.Bounds(Hero.position + delta));
            bool wall = Arena.Blocked(Hero.position + Vector3.up * 1.48f, at + Vector3.up, out var hit);
            if (wall) at = hit.point + hit.normal * .075f;
            pulses.Add(new Pulse {
                Spell = action, Center = at, Direction = facing, Wall = wall,
                Remaining = action == Move.Storm ? 6 : 1,
                Delay = action == Move.Ice ? 17 : action == Move.Fire ? 36 : 15
            });
            Emit(action.Name(), at, facing);
        }

        void Slash()
        {
            Move action = actions.Action;
            bool heavy = action == Move.Slash3;
            float reach = heavy ? 5 : 4.24f;
            float damage = heavy ? 225 : action == Move.Slash1 ? 112 : 135;
            // Resolve visibility against the intact wall before changing it.
            foreach (var wolf in pack)
            {
                if (!wolf.Targetable) continue;
                Vector3 delta = Arena.Flat(wolf.Root.position - Hero.position);
                if (delta.sqrMagnitude > reach * reach) continue;
                if (!heavy && Vector3.Dot(delta.normalized, facing) < -.15f) continue;
                if (Arena.Blocked(Chest, wolf.Chest, out _)) continue;
                Hit(wolf, damage, heavy ? 17 : 6, heavy, false);
                actions.Restore(4);
            }
            float power = heavy ? .72f : .35f;
            float radius = heavy ? 1.8f : 1.27f;
            if (Arena.BladeContact(Chest, facing, heavy, out var point, out var direction))
            {
                terrain.Impact(point, direction, power, radius, action.Name());
                clock.Stop(heavy ? 6 : 3);
            }
            else if (Hero.position.y - terrain.Height(Hero.position) < .55f)
            {
                point = Ground(Arena.Bounds(Hero.position + facing * (heavy ? 2.7f : 2.15f)));
                terrain.Impact(point, facing, power, radius, action.Name());
            }
        }

        void UpdatePulses()
        {
            for (int i = pulses.Count - 1; i >= 0; --i)
            {
                var p = pulses[i];
                if (--p.Delay > 0) continue;
                bool fire = p.Spell == Move.Fire;
                bool ice = p.Spell == Move.Ice;
                bool final = p.Remaining == 1;
                Vector3 from = p.Wall ? p.Center : Ground(p.Center) + Vector3.up;
                Vector3 point = p.Wall ? p.Center : Ground(p.Center);
                // Storm's intermediate bolts spread around the locked target.
                // Clip each trajectory to the near side of any intervening wall.
                if (p.Spell == Move.Storm && !p.Wall && p.Remaining < 6 && !final)
                {
                    float angle = (6 - p.Remaining) * 137.508f;
                    point = Ground(Arena.Bounds(point + Quaternion.Euler(0, angle, 0) * p.Direction * 2.4f));
                    if (Arena.Blocked(from, point + Vector3.up, out var hit))
                        point = hit.point + hit.normal * .075f;
                }
                float range = ice ? 6 : fire ? 7 : 12;
                foreach (var wolf in pack)
                {
                    if (!wolf.Targetable || Arena.Flat(wolf.Root.position - p.Center).sqrMagnitude > range * range)
                        continue;
                    if (Arena.Blocked(from, wolf.Chest, out _)) continue;
                    Hit(wolf, ice ? 160 : fire ? 325 : 134, fire ? 13 : 0, fire || final, ice);
                }
                float radius = ice ? 2.7f : fire ? 3.25f : final ? 2.6f : 1.65f;
                float power = ice ? .95f : fire ? 1.3f : .8f;
                terrain.Impact(point, p.Direction, power, radius, p.Spell.Name());
                Emit(ice ? "iceHit" : fire ? "fireHit" : "stormHit", point, p.Direction, final && !ice && !fire ? 1.5f : 1);
                if (--p.Remaining == 0) pulses.RemoveAt(i);
                else p.Delay = 36;
            }
        }

        void Hit(FrostWolf wolf, float damage, float force, bool heavy, bool freeze)
        {
            Vector3 away = Arena.Flat(wolf.Root.position - Hero.position).normalized;
            wolf.Hit(damage, away * force, heavy, freeze);
            ++Combo;
            comboWindow = 276;
            clock.Stop(heavy ? 8 : 4);
            Emit("hit", wolf.Chest, away, heavy ? 1.5f : 1);
            if (wolf.Alive) return;
            DefeatedMask |= wolf.Bit;
            Emit("death", wolf.Root.position, away);
            if (Victory)
            {
                HP = MaxHP;
                actions.Restore(MaxMP);
            }
        }

        void Bite(FrostWolf wolf, Vector3 target)
        {
            Vector3 direction = Arena.Flat(target - wolf.Root.position).normalized;
            target = Ground(target);
            bool wall = Arena.Blocked(wolf.Chest, target + Vector3.up, out var hit);
            if (wall) target = hit.point;
            Emit("wolf", target, direction);
            terrain.Impact(target, direction, .35f, .85f, "wolf");
            if (wall || IsDead) return;
            float miss = Arena.Flat(Hero.position - target).magnitude;
            if (actions.Dodging && miss < 7.45f) actions.RewardDodge();
            if (actions.Protected || miss > 2.45f || Arena.Blocked(wolf.Chest, Chest, out _)) return;
            HP = Mathf.Max(0, HP - 85);
            actions.Hurt(IsDead);
            recoil = direction * 5;
            clock.Stop(6);
            Emit("hurt", Chest, direction);
            if (!IsDead) return;
            pulses.Clear();
            Hero.position = Ground(Hero.position);
            Emit("death", Hero.position, direction);
        }
    }
}
