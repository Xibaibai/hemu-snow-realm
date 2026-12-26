using UnityEngine;

namespace Hemu
{
    public sealed partial class HemuEffects
    {
        struct BladeSample
        {
            public Vector3 pivot, axis;
            public float age;
        }
        readonly BladeSample[] blade = new BladeSample[24];
        int bladeCount;
        void ClearBlade() => bladeCount = 0;

        void TraceBlade(float t, float phase, Color tint)
        {
            if (!sword) sword = FindSword(combat.Hero);
            if (!sword || phase > .82f) return;
            if (bladeCount == 0 || t > blade[bladeCount-1].age)
            {
                int first = 0;
                while (first < bladeCount && t-blade[first].age > .12f) ++first;
                if (first == 0 && bladeCount == blade.Length) ++first;
                if (first > 0)
                {
                    System.Array.Copy(blade,first,blade,0,bladeCount-first);
                    bladeCount -= first;
                }
                blade[bladeCount++] = new BladeSample {pivot = sword.position,axis = sword.up,age = t};
            }
            // Interpolate around the moving grip, never shorten the blade to a
            // chord when one frame covers a large part of the swing.
            float strength = Ease(phase*9)*(1-Ease((phase-.57f)*4));
            for (int i = 1; i < bladeCount; ++i)
            {
                BladeSample a = blade[i-1], b = blade[i];
                int steps = performance ? 3 : 5;
                for (int k = i==1 ? 0 : 1; k <= steps; ++k)
                {
                    float f = k/(float)steps;
                    float u = 1 - (t-Mathf.Lerp(a.age,b.age,f))/.12f;
                    Vector3 p = Vector3.Lerp(a.pivot,b.pivot,f);
                    Vector3 d = Vector3.Slerp(a.axis,b.axis,f);
                    lightMesh.Pair(p + d*.23f,p + d*1.65f,Fade(tint,u*strength),u*.91f,1,t,k!=0);
                }
            }
            Glow(sword.position+sword.up*1.38f,.48f,Fade(tint,strength));
        }

        void Slash(Event e, float t)
        {
            bool spin = e.kind == "slash3";
            float sign = e.kind == "slash2" ? -1 : 1;
            float phase = t/e.duration;
            Color tint = spin ? Gold : Frost;
            TraceBlade(t,phase,tint);
            float attack = Ease((phase-.045f)/(spin ? .74f : .55f));
            float trail = Ease((phase-(spin ? .54f : .37f))/(spin ? .46f : .63f));
            if (attack <= trail) return;
            float force = Ease(phase*8)*(1-Ease((phase-.47f)/.53f));
            float turn = spin ? 6.64f : 3.4f;
            float start = spin ? -2.055f : -1.7f;
            Vector3 origin = combat.Hero.position;
            Vector3 side = Vector3.Cross(Up,e.forward);
            int steps = performance ? 28 : 50;
            if (spin) steps *= 2;
            // A separate wind edge makes the extended melee reach legible beyond
            // the physical blade. Both cross the forward axis near the 32% marker.
            for (int layer = 0; layer < (performance ? 2 : 3); ++layer)
            {
                for (int i = 0; i <= steps; ++i)
                {
                    float u = i/(float)steps;
                    float v = Mathf.Lerp(trail,attack,u*(1-.12f*layer));
                    float a = (start+turn*v)*sign;
                    Vector3 radial = e.forward*Mathf.Cos(a) + side*Mathf.Sin(a);
                    float y = spin ? 1.17f+.37f*Mathf.Sin(a*1.61f) : 1.18f+sign*(1.03f-v*1.8f);
                    float radius = (spin ? 4.12f : 3.51f) + .61f*phase - .54f*(1-v);
                    if (layer == 1) { radius += .23f-.49f*u; y += .21f*Mathf.Sin(u*3.14f); }
                    if (layer == 2) { radius -= 1.6f*u; y -= .23f; }
                    Vector3 q = origin+radial*radius+Up*y;
                    Vector3 width = (radial + Up*.54f)*(layer==0 ? 1.23f : layer==1 ? .18f : .59f);
                    Color colour = layer==1 ? (spin ? Frost : Gold) : tint;
                    lightMesh.Pair(q-width,q+width,Fade(colour,force*(layer==2 ? .5f : .91f)),u,1,phase,i>0);
                }
            }
            Illuminate(origin+e.forward*1.6f+Up,tint,.56f*force,4.3f);
            Sparks(e,t-.087f,origin+e.forward*1.9f+Up,tint,spin ? 42 : 24,9,3,.33f);
        }

        void Movement(Event e, float t)
        {
            float age = t/e.duration;
            bool dash = e.kind == "dash";
            if (dash)
            {
                Vector3 side = Vector3.Cross(Up,e.forward);
                // Follow the actual endpoint so a blocked dodge stops at the wall.
                if (t <= .25f) dashEnd = combat.Hero.position;
                float tail = Ease((t-.097f)/.39f);
                for (int j = 0; j < 3; ++j)
                {
                    float sign = j==1 ? -1 : 1;
                    for (int i = 0; i <= 18; ++i)
                    {
                        float u = i/18f;
                        float f = Mathf.Lerp(tail,1,u);
                        float a = 4*f+1.29f*j+t*4;
                        Vector3 p = Vector3.Lerp(e.point,dashEnd,f);
                        p += Up*(.77f+.38f*Mathf.Sin(a)) + side*(sign*(.49f+.26f*Mathf.Cos(a)));
                        Vector3 d = (Up+side*(.37f*sign))*(j==2 ? .098f : .48f);
                        lightMesh.Pair(p-d,p+d,Fade(j==2 ? Gold : Frost,1-tail),u,1,age,i>0);
                    }
                }
            }
            else Ring(e.point,.21f+1.39f*Ease(age),.113f,Fade(Mist,.51f*(1-age)));
            var rng = new Sequence(e.seed*3911u);
            for (int i = 0; i < (performance ? 7 : 12); ++i)
            {
                Vector3 p = e.point + Dir(rng.Next()*Tau)*((.15f+age)*rng.Next());
                if (dash) p += (dashEnd-e.point)*rng.Next();
                float r = .21f+(.38f+rng.Next()*.52f)*age;
                p += Up*(age*(.26f+.37f*rng.Next()));
                lightMesh.Patch(p,right*r,vertical*r,Fade(Mist,.47f*(1-age)),5,age*.095f+rng.Next());
            }
            Sparks(e,t,e.point+Up*.13f,Frost,24,4,4,.48f);
        }
        Vector3 dashEnd;

        void Contact(Event e, float t)
        {
            float age = t/e.duration;
            bool wolf = e.kind=="wolf", death = e.kind=="death";
            Color c = wolf || e.kind=="hurt" ? Danger : death ? Frost : Gold;
            Vector3 p = e.point + (wolf ? Up*.47f : death ? Up*.89f : Vector3.zero);
            if (wolf)
            {
                Vector3 side = Vector3.Cross(Up,e.forward);
                for (int j = -1; j <= 1; j++)
                {
                    for (int i = 0; i <= 14; i++)
                    {
                        float u = i/14f;
                        Vector3 q = p+side*(j*.23f-.69f*u+.38f) + Up*(1.16f-1.63f*u);
                        q += e.forward*(Mathf.Sin(u*Mathf.PI)+age-.58f);
                        lightMesh.Pair(q-side*.21f,q+side*.21f,Fade(c,1-age),u,1,age,i>0);
                    }
                }
            }
            float flash = 1-Ease(t/.19f);
            Glow(p,1.26f*e.power,Fade(c,flash));
            Illuminate(p,c,1.11f*flash,2.93f);
            if (!wolf)
            {
                Vector3 d = (right + vertical*.34f)*e.power;
                Segment(p-d,p+d,Fade(c,flash),.13f);
                Segment(p-vertical*.56f,p+vertical*.56f,Fade(Mist,flash),.07f);
            }
            Sparks(e,t,p,c,death ? 64 : 25,death ? 6 : 9,death ? 10 : 5,e.duration);
        }

        void Warning(Vector3 p, float progress)
        {
            // Split the disk into radial bands so the warning follows snow pits.
            const int bands = 5;
            int steps = performance ? 28 : 42;
            Color c = Fade(Danger,.63f+.37f*progress);
            for (int j = 0; j < bands; ++j)
            {
                for (int i = 0; i <= steps; ++i)
                {
                    Vector3 d = Dir(Tau*i/steps);
                    for (int edge = 0; edge < 2; ++edge)
                    {
                        Vector3 uv = d*((j+edge)/(float)bands);
                        lightMesh.Vertex(Ground(p+uv*(2.45f/.945f)),c,new Vector4(uv.x,uv.z,4,progress));
                    }
                    if (i > 0) lightMesh.Join();
                }
            }
        }
    }
}
