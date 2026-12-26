using System;

namespace Hemu
{
    /// <summary>A single 25 cm grid shared by actors, terrain triangles and PhysX.</summary>
    public sealed class SnowSurface
    {
        public const int X0 = -55, Z0 = -35, Scale = 4, Width = 110 * Scale, Depth = 120 * Scale;
        public struct Sample
        {
            public float height, baseHeight;
            public byte trail, dent, soot, ice;
            public bool locked;
        }

        public readonly Sample[] data = new Sample[(Width + 1) * (Depth + 1)];

        public SnowSurface(Func<float, float, bool> fixedCabin)
        {
            for (int j = 0; j <= Depth; j++)
            {
                float z = Z0 + j / (float)Scale;
                float path = .8f * Sin(z * .124f) + .36f * Sin(z * .25f);
                for (int i = 0; i <= Width; i++)
                {
                    float x = X0 + i / (float)Scale;
                    int k = j * (Width + 1) + i;
                    if (Protected(x, z) || (fixedCabin != null && fixedCabin(x,z)))
                    {
                        data[k].locked = true;
                        continue;
                    }
                    float drift = .56f * Sin(x*.51f + z*.19f) + .24f * Sin(z*1.65f + x*.75f) +
                                  .16f * Sin(z*3.22f - x*1.7f);
                    float d = Math.Abs(x - path + drift*.17f);
                    float road = 1 - Smooth(1.26f, 2.25f, d);
                    float rut = 1 - Smooth(.07f, .25f, Math.Abs(d-.86f));
                    float porch = x > 0 && x < 4 ? 1 - Smooth(.65f, 1.5f, Math.Abs(z-10+drift*.25f)) : 0;
                    float packed = Math.Max(road, porch);
                    float h = drift*(.086f-.06f*packed) + .042f*(1-packed) - .042f*rut;
                    data[k].height = data[k].baseHeight = h;
                    data[k].trail = (byte)(packed*(100+drift*32)+rut*106);
                }
            }
        }

        static bool Protected(float x, float z) =>
            (z >= 49.5f && z <= 70.5f) ||
            (Math.Abs(x-8) <= 4.25f && Math.Abs(z-10) <= 5.25f) ||
            (Math.Abs(x-3.3f) <= 1.15f && Math.Abs(z-10) <= 1.65f);

        static float Sin(float x) => (float)Math.Sin(x);
        static float Clamp(float t) => Math.Max(0, Math.Min(1, t));
        static float Smooth(float lo, float hi, float t)
        {
            t = Clamp((t-lo)/(hi-lo));
            return t*t*(3 - 2*t);
        }

        public float Height(float x, float z)
        {
            float u = Math.Max(0, Math.Min(Width, (x - X0) * Scale));
            float v = Math.Max(0, Math.Min(Depth, (z - Z0) * Scale));
            int i = Math.Min((int)u, Width - 1), j = Math.Min((int)v, Depth - 1);
            int q = i + j * (Width + 1);
            u -= i;
            v -= j;
            // The diagonal here must match both triangles uploaded to every mesh.
            float b = data[q+1].height, c = data[q+Width+1].height;
            if (u+v <= 1) return data[q].height*(1-u-v)+b*u+c*v;
            return data[q+Width+2].height*(u+v-1)+b*(1-v)+c*(1-u);
        }

        public bool CanMark(float x, float z)
        {
            int i = (int)Math.Round((x-X0)*Scale), j = (int)Math.Round((z-Z0)*Scale);
            return i >= 0 && j >= 0 && i <= Width && j <= Depth && !data[i+j*(Width+1)].locked;
        }

        public bool Stamp(float x, float z, float fx, float fz, float power, float radius, string kind)
        {
            bool boot = kind == "step";
            bool slash = kind == "slash1" || kind == "slash2" || kind == "slash3";
            float extent = radius * 1.2f;
            int x1 = Math.Max(0,(int)Math.Floor((x-extent-X0)*Scale));
            int x2 = Math.Min(Width,(int)Math.Ceiling((x+extent-X0)*Scale));
            int z1 = Math.Max(0,(int)Math.Floor((z-extent-Z0)*Scale));
            int z2 = Math.Min(Depth,(int)Math.Ceiling((z+extent-Z0)*Scale));
            bool dirty = false;
            for (int j = z1; j <= z2; j++)
            for (int i = x1; i <= x2; i++)
            {
                int k = i + j*(Width+1);
                if (data[k].locked) continue;
                float dx = X0+i/(float)Scale-x, dz = Z0+j/(float)Scale-z;
                float along = dx*fx+dz*fz, across = dx*fz-dz*fx;
                if (slash) along = (along + .28f*across*across/radius) * 2.65f;
                if (boot) across *= 1.5f;
                float d = (float)Math.Sqrt(along*along+across*across)/radius;
                if (!boot) d *= 1 + .06f*Sin(dx*8+dz*11) + .05f*Sin(dx*15-dz*4);
                if (d > 1.16f) continue;
                float depth = 1-Smooth(.04f, .89f, d);
                float rim = 1-Smooth(0,.23f,Math.Abs(d-.87f));
                var s = data[k];
                if (boot)
                    s.height = Math.Min(s.height,s.baseHeight-.036f*depth);
                else
                {
                    float offset = s.height-s.baseHeight+power*(.094f*rim-.365f*depth);
                    s.height = s.baseHeight+Math.Max(-.55f,Math.Min(.15f,offset));
                    byte tone = (byte)(255*Clamp(depth*power*1.35f));
                    if (kind == "fire") s.soot = Math.Max(s.soot, tone);
                    if (kind == "ice") s.ice = Math.Max(s.ice, tone);
                    s.dent = Math.Max(s.dent,(byte)(255*Clamp(depth*power*1.6f)));
                }
                data[k] = s;
                dirty = true;
            }
            return dirty;
        }
    }
}
