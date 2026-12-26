using System;

namespace Hemu
{
    // Gameplay, attack markers, animation phase and hit stop share this clock.
    // Store timeouts in ticks so that a 30 Hz render frame can cross a marker once.
    internal sealed class CombatClock
    {
        public const float Delta = 1f / 120;
        double accumulated;
        int stopped;

        public void Accumulate(float seconds) => accumulated += Math.Min(.25, seconds) * 120;
        public void Stop(int ticks) => stopped = Math.Max(stopped, ticks);

        public bool Consume()
        {
            while (accumulated >= 1 - 1e-6)
            {
                accumulated -= 1;
                if (stopped == 0) return true;
                --stopped;
            }
            return false;
        }
    }

    internal enum Move
    {
        Idle, Run, Jump, Slash1, Slash2, Slash3, Dash, Ice, Fire, Storm, Hurt, Dead, Attack
    }

    internal static class Moves
    {
        static readonly string[] Names = {
            "idle", "run", "jump", "slash1", "slash2", "slash3", "dash",
            "ice", "fire", "storm", "hurt", "dead", "attack"
        };
        public static string Name(this Move move) => Names[(int)move];
        public static bool IsSlash(this Move move) => move >= Move.Slash1 && move <= Move.Slash3;
        public static bool IsSpell(this Move move) => move >= Move.Ice && move <= Move.Storm;
    }

    internal sealed class HeroTimeline
    {
        // Durations in 1/120 s. The final 31% of each casting clip is an
        // interruptible recovery, played after control has returned to the player.
        static int Duration(Move move) => move switch
        {
            Move.Slash1 => 42, Move.Slash2 => 48, Move.Slash3 => 65,
            Move.Dash => 30, Move.Ice => 48, Move.Fire => 56, Move.Storm => 70,
            Move.Hurt => 21, Move.Dead => 102, _ => 1
        };

        static int Cooldown(Move move) => move switch
        {
            Move.Dash => 138, Move.Ice => 600, Move.Fire => 840, Move.Storm => 1680, _ => 0
        };

        static int Cost(Move move) => move switch
        {
            Move.Ice => 45, Move.Fire => 65, Move.Storm => 110, _ => 0
        };

        public const float MaxMana = 300;
        public Move Action { get; private set; }
        public float Mana { get; private set; } = MaxMana;
        public float Phase { get; private set; }
        public float PreviousPhase { get; private set; }
        public bool Started { get; private set; }
        public bool Contact => Action.IsSlash() && PreviousPhase < .32f && Phase >= .32f;
        public bool Protected => invincible > 0;
        public bool Dodging => dodge > 0;

        // The difference between two samples integrates to exactly one stride,
        // even for actions whose impact point lies between simulation ticks.
        public float Travel => TravelAt(Phase) - TravelAt(PreviousPhase);
        float TravelAt(float phase)
        {
            float t = Action == Move.Dash ? phase : Math.Min(1, phase / .36f);
            return t * t * (3 - 2 * t);
        }

        readonly int[] cooldowns = new int[(int)Move.Storm + 1];
        int elapsed, invincible, dodge, chain, chainWindow, buffered;
        Move pending;

        public HeroTimeline(int protection = 0) => invincible = protection;
        public void Restore(float amount) => Mana = Math.Min(MaxMana, Mana + amount);
        public void ClearInput() => buffered = 0;
        public float Remaining(Move move) =>
            Cooldown(move) == 0 ? 0 : cooldowns[(int)move] / (float)Cooldown(move);

        public void Queue(Move move)
        {
            if (cooldowns[(int)move] > 12 || Mana < Cost(move)) return;
            pending = move;
            buffered = 63;
        }

        public void RewardDodge()
        {
            dodge = 0;
            Restore(38);
            cooldowns[(int)Move.Ice] = Math.Max(0, cooldowns[(int)Move.Ice] - 180);
        }

        public void Hurt(bool lethal)
        {
            invincible = 65;
            Begin(lethal ? Move.Dead : Move.Hurt);
        }

        void Begin(Move move)
        {
            if (move == Move.Slash1)
            {
                chain = chainWindow > 0 ? (chain + 1) % 3 : 0;
                chainWindow = 113;
                move = (Move)((int)Move.Slash1 + chain);
            }
            if (move == Move.Dash)
            {
                dodge = 44;
                invincible = Math.Max(invincible, dodge);
            }
            if (Cooldown(move) > 0) cooldowns[(int)move] = Cooldown(move);
            Mana -= Cost(move);
            Action = move;
            Started = true;
            elapsed = 0;
            Phase = PreviousPhase = 0;
        }

        public void Advance(bool attackHeld)
        {
            Started = false;
            if (invincible > 0) --invincible;
            if (dodge > 0) --dodge;
            if (chainWindow > 0) --chainWindow;
            for (int i = (int)Move.Dash; i <= (int)Move.Storm; ++i)
                if (cooldowns[i] > 0) --cooldowns[i];

            if (Action != Move.Dead && Phase >= 1) Action = Move.Idle;
            if (buffered > 0)
            {
                --buffered;
                bool cancel = pending == Move.Dash && Action != Move.Hurt && Action != Move.Dead;
                if ((Action == Move.Idle || cancel) && cooldowns[(int)pending] == 0)
                {
                    Begin(pending);
                    ClearInput();
                }
            }
            if (Action == Move.Idle && attackHeld) Begin(Move.Slash1);
            PreviousPhase = Phase;
            if (Action == Move.Idle) Phase = 0;
            else if (Phase < 1) Phase = ++elapsed / (float)Duration(Action);
        }
    }
}
