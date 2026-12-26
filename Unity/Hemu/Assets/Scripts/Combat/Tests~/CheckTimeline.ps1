# Standalone test for the actual combat timeline. Works without an editor or a scene.
$ErrorActionPreference = "Stop"
$source = Join-Path $PSScriptRoot "../CombatTimeline.cs"
$tests = @'
namespace Hemu
{
    public static class CheckTimeline
    {
        static void Check(bool ok, string message)
        {
            if (!ok) throw new System.Exception(message);
        }

        static void Chain(int fps)
        {
            var clock = new CombatClock();
            var hero = new HeroTimeline();
            int elapsed = 0, strikes = 0;
            for (int f = 0; f < fps * 3 / 2; ++f)
            {
                clock.Accumulate(1f / fps);
                while (clock.Consume())
                {
                    ++elapsed;
                    hero.Advance(true);
                    if (!hero.Contact) continue;
                    ++strikes;
                    Check(hero.Action == (Move)((int)Move.Slash1 + strikes - 1), "chain order");
                    Check(hero.Phase >= .32f && hero.PreviousPhase < .32f, "contact marker");
                    clock.Stop(4);
                    clock.Stop(2);
                }
            }
            Check(strikes == 3, "held input must hit three times at " + fps);
            Check(elapsed == 168, "stop should consume 12 ticks at " + fps);
        }

        public static void Run()
        {
            Chain(30);
            Chain(60);
            Chain(144);
            var hero = new HeroTimeline();
            hero.Queue(Move.Slash1);
            hero.Advance(false);
            hero.Queue(Move.Fire);
            for (int i = 1; i < 42; ++i) hero.Advance(false);
            Check(hero.Action == Move.Slash1 && hero.Mana == 300, "no early charge");
            hero.Advance(false);
            Check(hero.Started && hero.Action == Move.Fire && hero.Mana == 235, "buffered cast");
            hero.Queue(Move.Dash);
            hero.Advance(false);
            Check(hero.Action == Move.Dash && hero.Protected, "dash cancel");
            float distance = 0;
            hero.Queue(Move.Fire);
            for (int i = 0; i < 120; ++i)
            {
                if (hero.Action == Move.Dash) distance += 5 * hero.Travel;
                hero.Advance(false);
            }
            Check(System.Math.Abs(distance - 5) < .001, "dash travelled five metres");
            Check(!hero.Protected && hero.Mana == 235 && hero.Remaining(Move.Fire) > .8f,
                "no repeat charge during cooldown");
            hero.Queue(Move.Storm);
            hero.ClearInput();
            hero.Advance(false);
            Check(hero.Action == Move.Idle && !hero.Started, "release cancels queue");
            hero.Hurt(false);
            hero.Queue(Move.Slash1);
            for (int i = 0; i < 21; ++i) hero.Advance(false);
            Check(hero.Action == Move.Hurt, "hit stun");
            hero.Advance(false);
            Check(hero.Action == Move.Slash1 && hero.Started, "recover into buffered attack");
            hero.Hurt(true);
            for (int i = 0; i < 240; ++i) hero.Advance(true);
            Check(hero.Action == Move.Dead && hero.Phase == 1, "dead holds final pose");
        }
    }
}
'@
if (!(Test-Path $source)) { throw "No combat timeline implemented" }
Add-Type -TypeDefinition ((Get-Content $source -Raw) + [Environment]::NewLine + $tests)
[Hemu.CheckTimeline]::Run()
Write-Output "Combat timeline checks passed"
