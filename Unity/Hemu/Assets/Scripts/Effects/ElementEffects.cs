using UnityEngine;

namespace Hemu
{
    public sealed partial class HemuEffects
    {
        void Channel(Event e, float t)
        {
            float f = t/e.duration;
            bool fireball = e.kind=="fire";
            Color c = fireball ? Flame : e.kind=="ice" ? Frost : Arc;
            Vector3 palm = combat.Hero.position+Up*1.41f+e.forward*.66f;
            Glow(palm,.43f+.35f*f,Fade(c,.86f));
            float radius = 1.48f+1.27f*(1-Ease(f));
            for (int i = 0; i < 6; i++)
            {
                float a = i*Tau/6+f*.69f;
                Ring(e.point,radius,.126f,c,a,.74f);
                Vector3 s = Ground(e.point+Dir(a+.37f)*(radius+.21f));
                Vector3 end = Ground(e.point+Dir(a+.37f)*(radius-.47f));
                Segment(s,end,Fade(c,.83f),.069f);
            }
            // Accelerating trajectory meets the wall or ground at its exact
            // combat contact marker. The damage and the flash are separate events.
            if (fireball)
            {
                Vector3 center = e.point + (Up*5.1f-e.forward*3.61f)*(1-f*f);
                Volume(center,Vector3.one*(.72f+.46f*f),.17f*f,e.seed%23);
                for (int i = 1; i <= 3; ++i)
                {
                    float h = i*.52f;
                    Vector3 q = center+(Up-e.forward*.68f)*h;
                    Glow(q,1.3f-.21f*i,Fade(i==1 ? Gold : Flame,1-i*.21f));
                }
                Illuminate(center,c,1.82f,5.3f);
            }
            else
            {
                Vector3 head = Vector3.Lerp(palm,e.point,f)+Up*(1.02f*Mathf.Sin(f*Mathf.PI));
                Glow(head,.81f,c);
                Segment(head,Vector3.Lerp(palm,head,.64f),Fade(c,.79f),.12f);
                Illuminate(head,c,1.22f,4);
            }
        }

        void Blast(Event e, float t, Color c, float radius, float power)
        {
            float f = Mathf.Clamp01(t/.39f);
            Vector3 center = e.point + Up*.83f;
            float shock = 1-Ease(f);
            float flash = 1-Ease(t/.23f);
            if (shock > 0)
            {
                Ring(e.point,.46f+(radius-.46f)*Ease(f),.42f,Fade(c,.92f*shock));
                Glow(center,3.4f*e.power,Fade(c,flash));
                Illuminate(center,c,power*(.52f*shock+flash),radius);
            }
            Sparks(e,t,center,c,52,13,9,.53f);
        }

        void Freeze(Event e, float t)
        {
            Blast(e,t,Frost,6,1.76f);
            var rng = new Sequence(e.seed*98173u);
            int count = performance ? 15 : 24;
            bool wall = surface && e.point.y-surface.Height(e.point) > .61f;
            for (int i = 0; i < count; i++)
            {
                float a = i*2.39996f+rng.Next()*.29f;
                Vector3 radial = Dir(a);
                float distance = .44f+2.76f*rng.Next();
                float lean = .24f+.61f*rng.Next();
                Vector3 basePoint = e.point+radial*distance;
                Vector3 axis = (Up + radial*lean).normalized;
                if (wall)
                {
                    radial = Vector3.Cross(Up,e.forward)*Mathf.Cos(a)+Up*Mathf.Sin(a);
                    basePoint = e.point+radial*(distance*.57f);
                    axis = (-e.forward + radial*lean + Up*.38f).normalized;
                }
                else basePoint = Ground(basePoint);
                float local = t-.061f*distance;
                float grow = 1-Mathf.Pow(1-Mathf.Clamp01(local/.22f),3);
                float length = (.74f+rng.Next()*2.67f)*(1.16f-distance*.14f)*grow;
                float radius = (.136f+.29f*rng.Next())*grow;
                float thaw = Ease((t-1.41f-.27f*rng.Next())/.47f);
                float seed = rng.Next();
                if (length <= .01f || thaw >= 1) continue;
                Vector3 u = Vector3.Cross(axis,Mathf.Abs(axis.y) > .89f ? Vector3.right : Up).normalized;
                Vector3 v = Vector3.Cross(axis,u);
                float sheen = Mathf.Repeat(t*.83f+seed,1)*1.74f-.29f;
                for (int j = 0; j < 6; ++j)
                {
                    for (int side = 0; side < 2; ++side)
                    {
                        float theta = (j+side)*Tau/6 + a;
                        Vector3 d = (u*Mathf.Cos(theta)+v*Mathf.Sin(theta))*radius;
                        float h = .68f+.109f*Mathf.Sin(theta+seed);
                        Vector3 shoulder = basePoint+axis*(length*h)+d*.77f;
                        ice.Vertex(basePoint+d-axis*.19f,Mist,new Vector4(side,0,thaw,sheen));
                        ice.Vertex(shoulder,Mist,new Vector4(side,h,thaw,sheen));
                    }
                    ice.Join();
                    for (int side = 0; side < 2; ++side)
                    {
                        float theta = (j+side)*Tau/6 + a;
                        Vector3 d = (u*Mathf.Cos(theta)+v*Mathf.Sin(theta))*radius;
                        float h = .68f+.109f*Mathf.Sin(theta+seed);
                        Vector3 shoulder = basePoint+axis*(length*h)+d*.77f;
                        Vector3 tip = basePoint+axis*length+u*(radius*.23f);
                        ice.Vertex(shoulder,Mist,new Vector4(side,h,thaw,sheen));
                        ice.Vertex(tip,Mist,new Vector4(.5f,1,thaw,sheen));
                    }
                    ice.Join();
                }
                if (i%3 == 0)
                    Glow(basePoint+axis*length,.54f,Fade(Frost,(1-thaw)*(.37f+.3f*Mathf.Sin(t*13+a))));
            }
            Sparks(e,t-1.58f,e.point+Up*1.81f,Mist,48,8,4,.56f);
        }

        void Eruption(Event e, float t)
        {
            Blast(e,t,Flame,7,2.64f);
            float f = t/e.duration;
            float grow = .16f+.84f*Ease(t/.135f);
            var rng = new Sequence(e.seed*29123u);
            Vector3 p = e.point;
            // The central column and orbiting smaller volumes have independent
            // updrafts. Small volumes dissipate first to uncover the targets.
            Vector3 halfSize = new Vector3(1.95f-.96f*f,1.45f+1.16f*f,1.95f-.96f*f)*grow;
            Volume(p+Up*(halfSize.y*.78f+f*1.52f),halfSize,f,0);
            int count = performance ? 4 : 7;
            for (int i = 0; i < count; ++i)
            {
                float angle = Tau*i/count+rng.Next()*.42f+f*1.36f;
                Vector3 d = Dir(angle);
                float age = f*(1.26f+rng.Next()*.47f);
                float width = grow*(.69f+.33f*rng.Next());
                float height = grow*(1.21f+.74f*rng.Next());
                float arc = 1.43f+1.12f*rng.Next();
                Vector3 q = p + d*grow*(1.16f+age*arc) + Up*(.57f*height+.51f*age);
                if (age < 1) Volume(q,new Vector3(width,height,width),age,i*.137f);
                Vector3 ash = q+Up*(f*2.58f);
                float r = 1.31f*f;
                Color soot = new Color(.069f,.051f,.049f,.43f*Mathf.Sin(Mathf.PI*f));
                lightMesh.Patch(ash,right*r,vertical*r,soot,5,f*.186f+i*.27f);
            }
            Illuminate(p+Up*1.77f,Flame,(1-f)*1.46f,6.6f);
            Sparks(e,t-.15f,p+Up*.36f,Gold,72,13,15,1.21f);
        }

        void Volume(Vector3 p, Vector3 halfSize, float age, float seed)
        {
            Color box = new Color(halfSize.x,halfSize.y,halfSize.z,age);
            for (int axis = 0; axis < 3; ++axis)
            {
                Vector3 n = axis==0 ? Vector3.right : axis==1 ? Up : Vector3.forward;
                Vector3 b = axis==0 ? Up : axis==1 ? Vector3.forward : Vector3.right;
                Vector3 a = Vector3.Cross(n,b);
                for (int side = -1; side <= 1; side+=2)
                {
                    for (int k = 0; k < 4; ++k)
                    {
                        // Cross(b,a) = n. Mirror one tangent along with the
                        // normal so that both faces wind outwards for back culling.
                        Vector3 local = n*side + a*(k<2 ? -side : side) + b*(k%2==0 ? -1 : 1);
                        fire.Vertex(p+Vector3.Scale(local,halfSize),box,new Vector4(local.x,local.y,local.z,seed));
                    }
                    fire.Join();
                }
            }
        }

        void Strike(Event e, float t)
        {
            Blast(e,t,Arc,e.power>1 ? 12 : 5.45f,2.6f*e.power);
            float echo = Mathf.Exp(-Mathf.Pow((t-.121f)*36,2));
            float power = Mathf.Exp(-t*7.6f)+echo*.47f;
            if (power < .024f) return;
            var rng = new Sequence(e.seed*5729u);
            Vector3 p = e.point;
            Vector3 current = p;
            Vector3 drift = Dir(rng.Next()*Tau);
            // Build up from the locked ground coordinate to keep the last metre
            // pinned. The same channel flickers twice before it cools.
            for (int i = 1; i <= 27; ++i)
            {
                float h = i*.66f;
                float spread = .12f+Mathf.Min(1,.082f*h);
                Vector3 q = p+Up*h+drift*(h*.18f);
                q += Dir(rng.Next()*Tau)*(spread*(.33f+rng.Next())) + right*(.052f*Mathf.Sin(i*3+t*62));
                float w = (.18f+.091f*rng.Next())*(.56f+.44f*power)*e.power;
                Segment(current,q,Fade(Arc,power),w);
                if (i%5==2 || (i%3==0 && !performance))
                {
                    Vector3 lateral = Dir(Tau*rng.Next());
                    Vector3 branch = q;
                    for (int k = 0; k < 7; ++k)
                    {
                        Vector3 next = branch + lateral*(.25f+.37f*rng.Next()) -
                            Up*(.21f+.34f*rng.Next()) + Dir(rng.Next()*Tau)*.31f;
                        if (next.y < p.y) break;
                        Segment(branch,next,Fade(Arc,power*(1-k*.13f)),w*(.63f-.057f*k));
                        branch = next;
                    }
                }
                current = q;
            }
            for (int i = 0; i < 9; i++)
            {
                Vector3 a = Ground(p);
                float angle = Tau*i/9;
                for (int j = 1; j <= 6; j++)
                {
                    Vector3 b = Ground(p+Dir(angle+.24f*(rng.Next()-.5f))*(j*.62f*e.power));
                    Segment(a,b,Fade(Arc,power*(1-j*.12f)),.13f);
                    a = b;
                }
            }
        }
    }
}
