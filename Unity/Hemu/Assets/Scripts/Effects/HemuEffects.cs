using System.Collections.Generic;
using UnityEngine;

namespace Hemu
{
    // Feedback is deliberately one-way. Nothing rendered here advances combat,
    // chooses a target or modifies the shared simulation's random state.
    public sealed partial class HemuEffects : MonoBehaviour
    {
        const float Tau = Mathf.PI * 2;
        static readonly Vector3 Up = Vector3.up;
        static readonly Color Frost = new Color(.022f, .56f, 1.42f);
        static readonly Color Gold = new Color(1.46f, .5f, .052f);
        static readonly Color Flame = new Color(1.56f, .126f, .006f);
        static readonly Color Arc = new Color(.39f, .106f, 1.71f);
        static readonly Color Danger = new Color(.97f, .039f, .015f);
        static readonly Color Mist = new Color(.73f, .87f, 1.02f);
        static readonly int Pulse = Shader.PropertyToID("_HemuPulse");
        static readonly int PulseColor = Shader.PropertyToID("_HemuPulseColor");

        struct Event
        {
            public string kind;
            public Vector3 point, forward;
            public float start, duration, power;
            public uint seed;
        }

        // Stateless across frames. Rewind to the event seed for each draw so
        // dropped frames don't change the trajectory of a single spark.
        struct Sequence
        {
            uint state;
            public Sequence(uint seed) { state = seed; }
            public float Next()
            {
                state ^= state << 13;
                state ^= state >> 17;
                state ^= state << 5;
                return (state & 0xffffffu) / 16777216f;
            }
        }

        readonly List<Event> events = new List<Event>(48);
        HemuCombat combat;
        HemuDestruction surface;
        Camera view;
        Transform sword;
        Texture3D turbulence;
        EffectMesh ice, fire, lightMesh;
        bool performance;
        Vector3 eye, right, vertical;
        uint serial = 11907;
        float previousTime, pulseStrength;
        Vector4 pulsePosition, pulseLight;

        public void Initialize(HemuCombat combat, bool performance)
        {
            this.combat = combat;
            surface = combat.GetComponent<HemuDestruction>();
            view = Camera.main;
            if (lightMesh == null)
            {
                turbulence = Noise();
                ice = new EffectMesh(transform, "Glacier", 2400, turbulence);
                fire = new EffectMesh(transform, "Pyre", 192, turbulence);
                lightMesh = new EffectMesh(transform, "SpellLight", 12000, turbulence);
            }
            sword = FindSword(combat.Hero);
            events.Clear();
            previousTime = combat.ClockSeconds;
            ClearBlade();
            SetPerformance(performance);
        }

        static Transform FindSword(Transform root)
        {
            if (!root) return null;
            if (root.name == "Sword") return root;
            for (int i = 0; i < root.childCount; ++i)
            {
                Transform match = FindSword(root.GetChild(i));
                if (match) return match;
            }
            return null;
        }

        static Texture3D Noise()
        {
            const int n = 32;
            var rng = new Sequence(88019);
            var data = new Color32[n*n*n];
            for (int i = 0; i < data.Length; ++i)
                data[i] = new Color32((byte)(rng.Next()*256), (byte)(rng.Next()*256),
                    (byte)(rng.Next()*256), 255);
            var volume = new Texture3D(n,n,n,TextureFormat.RGBA32,false)
            {
                name = "Hemu spell turbulence",
                filterMode = FilterMode.Bilinear,
                wrapMode = TextureWrapMode.Repeat
            };
            volume.SetPixels32(data);
            volume.Apply(false,true);
            return volume;
        }

        public void SetPerformance(bool performance)
        {
            this.performance = performance;
            fire?.SetPerformance(performance);
        }

        void OnDisable() => Shader.SetGlobalVector(PulseColor,Vector4.zero);

        void OnDestroy()
        {
            lightMesh?.Dispose();
            ice?.Dispose();
            fire?.Dispose();
            if (turbulence) Destroy(turbulence);
        }

        public void OnFeedback(string kind, Vector3 point, Vector3 forward, float strength)
        {
            float duration;
            switch (kind)
            {
                case "slash1": duration = .35f; break;
                case "slash2": duration = .4f; break;
                case "slash3": duration = 65f/120; break;
                case "ice": duration = 17f/120; break;
                case "fire": duration = .30f; break;
                case "storm": duration = .125f; break;
                case "iceHit": duration = 2.15f; break;
                case "fireHit": duration = 1.38f; break;
                case "stormHit": duration = .57f; break;
                case "death": duration = 1.07f; break;
                case "dash": case "jump": case "land": duration = .54f; break;
                case "hit": case "hurt": case "wolf": duration = .37f; break;
                default: return;
            }
            if (kind == "dash" || kind == "hurt" || IsSlash(kind))
            {
                ClearBlade();
                for (int i = events.Count-1; i >= 0; --i)
                    if (IsSlash(events[i].kind)) events.RemoveAt(i);
            }
            if (events.Count == events.Capacity) events.RemoveAt(0);
            events.Add(new Event
            {
                kind = kind, point = point, forward = forward.sqrMagnitude > .001f ? forward.normalized : Vector3.forward,
                start = combat.ClockSeconds, duration = duration, power = strength, seed = ++serial
            });
        }

        static bool IsSlash(string kind) => kind == "slash1" || kind == "slash2" || kind == "slash3";

        void LateUpdate()
        {
            if (!combat || !combat.Hero) return;
            if (!view) view = Camera.main;
            if (!view) return;
            float clock = combat.ClockSeconds;
            if (clock < previousTime)
            {
                events.Clear();
                sword = FindSword(combat.Hero);
                ClearBlade();
            }
            else if (Time.timeScale == 0) return;
            previousTime = clock;
            eye = view.transform.position;
            right = view.transform.right;
            vertical = view.transform.up;
            pulseStrength = 0;
            pulseLight = Vector4.zero;
            foreach (EnemyView enemy in combat.Enemies)
                if (enemy.Warning01 >= 0 && enemy.Health01 > 0) Warning(enemy.Target, enemy.Warning01);

            for (int i = events.Count-1; i >= 0; --i)
                if (clock-events[i].start >= events[i].duration) events.RemoveAt(i);
            for (int i = 0; i < events.Count; ++i)
            {
                Event e = events[i];
                float t = Mathf.Max(0,clock-e.start);
                switch (e.kind)
                {
                    case "slash1": case "slash2": case "slash3": Slash(e,t); break;
                    case "ice": case "fire": case "storm": Channel(e,t); break;
                    case "iceHit": Freeze(e,t); break;
                    case "fireHit": Eruption(e,t); break;
                    case "stormHit": Strike(e,t); break;
                    case "dash": case "land": case "jump": Movement(e,t); break;
                    default: Contact(e,t); break;
                }
            }
            Shader.SetGlobalVector(Pulse,pulsePosition);
            Shader.SetGlobalVector(PulseColor,pulseLight);
            ice.Upload();
            fire.Upload();
            lightMesh.Upload();
        }

        static Color Fade(Color c, float strength)
        {
            c.a = Mathf.Clamp01(strength);
            return c;
        }

        static float Ease(float t) => Mathf.SmoothStep(0,1,t);
        static Vector3 Dir(float radians) => new Vector3(Mathf.Sin(radians),0,Mathf.Cos(radians));

        Vector3 Ground(Vector3 p)
        {
            if (surface) p.y = surface.Height(p);
            return p + Up*.048f;
        }

        void Illuminate(Vector3 p, Color c, float strength, float radius)
        {
            // One shared contribution on the snow and scene materials. No extra
            // point light shadow map or visible-light culling pass is required.
            if (strength <= pulseStrength) return;
            pulseStrength = strength;
            pulsePosition = new Vector4(p.x,p.y,p.z,1/(radius*radius));
            pulseLight = new Vector4(c.r,c.g,c.b,0)*strength;
        }

        void Glow(Vector3 p, float size, Color c) =>
            lightMesh.Patch(p, right*size, vertical*size,c,3,0);

        void Segment(Vector3 from, Vector3 to, Color c, float halfWidth, float style = 0)
        {
            Vector3 tangent = (to-from).normalized;
            Vector3 side = Vector3.Cross(tangent,eye-from).normalized*halfWidth;
            Vector3 cap = tangent*(halfWidth*.18f);
            lightMesh.Pair(from-cap-side,from-cap+side,c,-1,style,0,false);
            lightMesh.Pair(to+cap-side,to+cap+side,c,1,style,0,true);
        }

        void Ring(Vector3 p, float radius, float width, Color c, float start = 0, float sweep = Tau)
        {
            int steps = Mathf.Max(5,Mathf.CeilToInt((performance ? 36 : 60)*(sweep/Tau)));
            for (int i = 0; i <= steps; i++)
            {
                float u = i/(float)steps;
                Vector3 d = Dir(start+sweep*u);
                Vector3 q = Ground(p+d*radius);
                lightMesh.Pair(q-d*width,q+d*width,c,u,0,0,i>0);
            }
        }

        void Sparks(Event e, float t, Vector3 p, Color c, int count, float speed, float lift, float life)
        {
            if (t >= life) return;
            var rng = new Sequence(e.seed*9937u);
            if (performance) count = (count*3)/5;
            for (int i = 0; i < count; i++)
            {
                Vector3 v = Dir(Tau*rng.Next())*(speed*(.21f+.79f*rng.Next())) + Up*(lift*rng.Next());
                float age = t-life*.17f*rng.Next();
                float span = life*(.46f+.36f*rng.Next());
                float w = .015f+.045f*rng.Next();
                if (age < 0 || age >= span) continue;
                // Analytic drag, then gravity. The head and tail use the same velocity.
                float drag = 1/(1+1.75f*age);
                Vector3 q = p + v*(age*drag) - Up*(4.9f*age*age);
                if (q.y < p.y-.45f) continue;
                Vector3 tail = (v*(drag*drag) - Up*(9.8f*age))*.026f;
                Segment(q-tail,q,Fade(i%4==0 ? Mist:c,1-age/span),w,2);
            }
        }
    }
}
