# Tests the production field with PowerShell Add-Type, without an editor licence.
$ErrorActionPreference = 'Stop'
$source = Get-Content -Raw -LiteralPath (Join-Path $PSScriptRoot '../SnowSurface.cs')
$checks = @'
namespace Hemu
{
    public static class SnowChecks
    {
        static void Expect(bool ok, string test)
        {
            if (!ok) throw new System.Exception(test);
        }

        public static void Run()
        {
            var s = new SnowSurface((x,z) => x < -20);
            float initial = s.Height(0, 10);
            s.Stamp(0,10,1,0,.8f,2f,"storm");
            Expect(s.Height(0,10) < initial-.17f, "storm crater");
            for (int i = 0; i < 9; i++)
            {
                s.Stamp(0,10,1,0,1.3f,4f,"fire");
                s.Stamp(8,10,1,0,1.3f,4f,"fire");
                s.Stamp(0,60,1,0,1.3f,4f,"fire");
                s.Stamp(-25,22,1,0,1.3f,4f,"fire");
            }
            Expect(Math.Abs(s.Height(0,10) - initial + .55f) < .001f, "bounded repeated impact");
            Expect(s.Height(8,10) == 0 && s.Height(0,60) == 0 && s.Height(-25,22) == 0, "protected areas");
            float foot = s.Height(-10,12);
            s.Stamp(-10,12,0,1,1,.35f,"step");
            Expect(s.Height(-10,12) < foot && s.Height(-10,12) > foot-.05f, "boot indentation");
            for (int j=0;j<2;j++)
            {
                float u = j==0 ? .3f : .7f;
                float expected = (1-u)*s.Height(1,11 + j*.25f) + u*s.Height(1.25f,11 + j*.25f);
                float actual = s.Height(1 + u*.25f,11 + j*.25f);
                Expect(Math.Abs(actual-expected)<.00001f, "interpolation at a cell edge");
            }
            s.Stamp(55,85,0,1,1.3f,4,"fire");
            Expect(!float.IsNaN(s.Height(55,85)), "far corner");
            Expect(Math.Abs(new SnowSurface(null).Height(0,10) - initial)<.00001f, "repeatable reset");
        }
    }
}
'@
Add-Type -TypeDefinition ($source + [Environment]::NewLine + $checks)
[Hemu.SnowChecks]::Run()
Write-Output 'Snow field checks passed'

