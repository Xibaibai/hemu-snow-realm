using UnityEngine;

namespace Hemu
{
    [DefaultExecutionOrder(900)]
    public sealed class HemuVillage : MonoBehaviour
    {
        readonly struct House
        {
            public readonly float x, z, yaw, scale, sin, cos;
            public House(float x, float z, float yaw, float scale)
            {
                this.x = x;
                this.z = z;
                this.yaw = yaw;
                this.scale = scale;
                sin = Mathf.Sin(yaw * Mathf.Deg2Rad);
                cos = Mathf.Cos(yaw * Mathf.Deg2Rad);
            }

            public Vector3 Local(float across, float forward) =>
                new Vector3(x + (across * cos + forward * sin) * scale, 0,
                            z + (forward * cos - across * sin) * scale);

            public bool Covers(float px, float pz, float pad)
            {
                float dx = px - x, dz = pz - z;
                float u = Mathf.Abs(dx * cos - dz * sin);
                float v = dx * sin + dz * cos;
                return (u <= 4.35f * scale + pad && Mathf.Abs(v) <= 3.48f * scale + pad) ||
                       (u <= 1.45f * scale + pad && v >= 0 && v <= 4.8f * scale + pad);
            }
        }

        // The first eastern plot (4..12, 5..15) belongs to the destructible lodge.
        // Each yaw points the front porch into the street or towards the river.
        static readonly House[] Houses = {
            new House(-10.4f,  7.5f, 126, .91f), new House(-12.5f, 23.4f, 139, 1.07f),
            new House( 11.8f, 24.4f,-125, .96f), new House( 10.3f, 38.5f,-151, .82f),
            new House(-10.7f, 39.3f, 121, .88f), new House(-10.6f,-12.6f,  45, .88f),
            new House( 11.7f,-10.5f, -67, 1.10f),new House(  1.7f,-24.1f, -13, 1.01f),
            new House(-24.5f, -3.2f,  59, .84f), new House( 23.5f,  4.3f, -79, .89f),
            new House(-29.9f, 13.7f, 128, 1.16f),new House(-25.4f, 32.6f,  53, .94f),
            new House( 27.4f, 27.7f, -58, 1.04f),new House( 36.5f, 11.6f,-133, .84f),
            new House( 38.2f, 40.3f, -13, .89f), new House(-40.5f, 38.8f,  25, 1.06f),
            new House(-11.6f, 78.7f, 149, .93f), new House(  9.7f, 78.9f,-160, 1.05f),
            new House( 24.1f, 79.5f,-171, .79f), new House(-26.2f, 77.7f, 139, .79f)
        };

        public static bool UnderFoundation(float x, float z)
        {
            foreach (House house in Houses)
                if (house.Covers(x, z, .25f)) return true;
            return false;
        }

        readonly System.Random random = new System.Random(2210);
        HemuScenerySet set;
        VillageInstances instances;
        Mesh hills, river;
        bool performance;

        public void Build(bool performance)
        {
            SetPerformance(performance);
            if (instances != null) return;
            set = Resources.Load<HemuScenerySet>("HemuScenerySet");
            if (!set) throw new System.InvalidOperationException("Run HemuSceneryImporter.Prepare before playing.");
            instances = new VillageInstances(set);
            hills = HemuValley.Hills();
            river = HemuValley.Ice();
            HemuValley.Attach(transform, hills, set.foothills);
            HemuValley.Attach(transform, river, set.ice);
            Courtyards();
            MainStreet();
            Riverbanks();
            Woods();
        }

        public void SetPerformance(bool performance) => this.performance = performance;

        void LateUpdate()
        {
            var camera = Camera.main;
            if (instances != null && camera) instances.Render(camera, performance);
        }

        void OnDestroy()
        {
            if (hills) Destroy(hills);
            if (river) Destroy(river);
        }

        float Range(float min, float max) => Mathf.Lerp(min, max, (float)random.NextDouble());
        static Vector3 At(float x, float z) => new Vector3(x, 0, z);

        void Prop(string id, Vector3 p, float yaw, float scale, float range = 72, bool extra = false) =>
            instances.Add(id, p, yaw, Vector3.one * scale, range, extra);

        GameObject Obstacle(string label, Vector3 p, float yaw)
        {
            var go = new GameObject(label) { layer = 8 };
            go.transform.SetParent(transform, false);
            go.transform.SetPositionAndRotation(p, Quaternion.Euler(0, yaw, 0));
            return go;
        }

        static void Box(GameObject go, Vector3 center, Vector3 size)
        {
            var collider = go.AddComponent<BoxCollider>();
            collider.center = center;
            collider.size = size;
        }

        void Courtyards()
        {
            int index = 0;
            foreach (House h in Houses)
            {
                float s = h.scale;
                Vector3 basePoint = At(h.x, h.z);
                Prop("Cabin", basePoint, h.yaw + set.cabinYaw, s, 155);
                var house = Obstacle("Log cabin", basePoint, h.yaw);
                Box(house, Vector3.up * (1.65f * s), new Vector3(8.52f, 3.62f, 6.64f) * s);
                Box(house, Vector3.up * (4.55f * s), new Vector3(4.3f, 2.2f, 6.67f) * s);
                Box(house, new Vector3(0, 2.6f, 3.96f) * s, new Vector3(2.82f, .35f, 1.6f) * s);
                for (int side = -1; side <= 1; side += 2)
                {
                    Box(house, new Vector3(1.08f * side, 1.2f, 4.35f) * s,
                        new Vector3(.21f, 2.5f, .21f) * s);
                    Drift(h.Local(side * 4.15f, 3.18f), h.yaw, s * Range(.78f,1.3f));
                    Drift(h.Local(side * 4.3f, -2.5f), h.yaw + 90, s * 1.25f);
                }
                Prop("Cask", h.Local(-2.02f, 4.06f), Range(0,360), s);
                if ((index & 1) == 0)
                    Prop("LogStack", h.Local(-4.91f, .69f), h.yaw + 90, s);
                if (++index % 3 == 0)
                    Prop("Rowan", h.Local(3.82f, 3.61f), Range(0,360), s, 53);
            }
        }

        void MainStreet()
        {
            // Stagger gates and leave the entire central strip clear for combat.
            Fence(-4.9f,-9, -5.1f,1.8f);
            Fence(4.95f,-8.2f, 5.25f,3.4f);
            Fence(-5.3f,10.7f, -5.05f,16.4f);
            Fence(-5.05f,16.4f, -12.7f,15.9f);
            Fence(5.5f,16.4f, 5.25f,20.2f);
            Fence(5.5f,16.4f, 12.8f,16.8f);
            Fence(-5.1f,27.5f, -5.62f,34.1f);
            Fence(5.35f,28.2f, 5.14f,33.4f);
            Fence(-21,5, -19.7f,16);
            Fence(17.8f,3.2f, 18.8f,14);
            Fence(-35,24, -27,24);
            Fence(23,35.6f, 30.7f,37.1f);
            Lamp(-5.05f,3.05f);
            Lamp(5.05f,4.14f);
            Lamp(-5.4f,17.55f);
            Lamp(5.35f,21.6f);
            Lamp(-5.25f,31.3f);
            Lamp(5.54f,34.8f);
            Lamp(-18.8f,7.8f);
            Lamp(18.6f,19);
            Prop("Sledge", At(-6.05f,-.1f), -79, 1.02f);
            Prop("Sledge", At(6.52f,18.7f), 71, .93f);
            Prop("Sledge", At(-6.78f,28.1f), 105, .82f);
            Prop("LogStack", At(-7.6f,14.85f), 182, .88f);
            Prop("Cask", At(6.18f,2.63f), 35, .97f);
            Prop("Rowan", At(5.7f,1.34f), 12, 1.1f);
            Prop("Rowan", At(-5.75f,1.86f), 76, .94f);
            for (int side = -1; side <= 1; side += 2)
            {
                for (float z = -13; z < 45; z += Range(1.25f, 3.4f))
                {
                    if (side > 0 && z > 3.55f && z < 16.5f) continue;
                    var edge = At(side * Range(4.65f, 5.55f), z);
                    Drift(edge, Range(67,118), Range(.55f, .98f));
                    Prop("Reeds", edge - Vector3.right * side * .5f, Range(0,360), Range(.62f, 1), 36);
                }
            }
            Tree(-7.25f, .85f, 8.4f, true);
            Tree(-7.83f,-3.5f, 12.6f, false);
            Tree( 7.31f, -.3f, 10.7f, false);
            Tree( 8.97f, 2.1f, 7.82f, true);
            Tree(-6.42f,13.1f, 10.3f, false);
            Tree( 6.88f,29.6f, 9.65f, true);
            Tree(-7.66f,32.4f, 10.6f, false);
            Tree( 7.68f,43.9f, 8.62f, false);
            Tree(-6.64f,43.6f, 8.84f, true);
        }

        void Lamp(float x, float z)
        {
            Prop("Lantern", At(x,z), set.lanternYaw + (x < 0 ? 180 : 0), 1, 98);
            Box(Obstacle("Lantern post", At(x,z), 0), Vector3.up * 1.78f, new Vector3(.2f, 3.7f, .2f));
        }

        void Fence(float x, float z, float endX, float endZ)
        {
            Vector3 start = At(x,z), span = At(endX,endZ) - start;
            float yaw = -Mathf.Atan2(span.z, span.x) * Mathf.Rad2Deg;
            int count = Mathf.Max(1, Mathf.RoundToInt(span.magnitude / 2.46f));
            Vector3 step = span / count;
            var scale = new Vector3(step.magnitude / 2.46f, 1, 1);
            Box(Obstacle("Split rail", start + span * .5f, yaw), Vector3.up * .56f,
                new Vector3(span.magnitude + .17f, 1.14f, .18f));
            for (int i = 0; i <= count; i++)
            {
                Vector3 p = start + step * i;
                Prop("FencePost", p, yaw, 1);
                if (i == count) break;
                instances.Add("FenceRail", p + step * .5f, yaw, scale, 72);
                if ((i & 1) == 0) instances.Add("FenceBrace", p + step * .5f, yaw, scale, 65);
            }
        }

        void Drift(Vector3 p, float yaw, float scale)
        {
            instances.Add("Drift", p, yaw, new Vector3(scale, scale * Range(.69f,1.16f), scale), 76);
        }

        void Riverbanks()
        {
            foreach (float x in new[] { 0, -36f })
            {
                float z = HemuValley.River(x);
                Prop("Bridge", new Vector3(x,.048f,z), 0, 1, 145);
                var rails = Obstacle("Bridge rails", At(x,z), 0);
                for (int s = -1; s <= 1; s += 2)
                {
                    Box(rails, new Vector3(s * 2.54f,.61f,0), new Vector3(.24f,1.3f,21.2f));
                    Lamp(x + s * 3.4f, z - 10.7f);
                    if (x == 0) Lamp(s * 3.4f, z + 10.7f);
                }
            }
            for (int side = -1; side <= 1; side += 2)
            {
                for (float x = -71; x < 71; x += Range(1.4f, 3.2f))
                {
                    if (Mathf.Abs(x) < 4.5f || Mathf.Abs(x + 36) < 4.5f) continue;
                    float z = HemuValley.River(x) + side * Range(8.56f,9.38f);
                    Drift(At(x,z), Range(-15,15), Range(.93f,1.93f));
                    if (random.Next(3) == 0) Rock(x, z - side * Range(.26f,1.75f), Range(.64f,2.45f));
                    else Prop("Reeds", At(x, z + side * .52f), Range(0,360), 1.18f, 45, true);
                }
            }
            Fence(-4.3f,48.05f, -14.6f,47);
            Fence(4.3f,48.5f, 17.5f,48.9f);
            Fence(-4.6f,71.7f, -14.2f,70.8f);
            Fence(4.6f,72.4f, 13.5f,72.8f);
        }

        void Rock(float x, float z, float size)
        {
            Vector3 p = new Vector3(x, HemuValley.Height(x,z), z);
            float yaw = Range(0,360);
            instances.Add("Boulder" + random.Next(3), p, yaw, new Vector3(size, size * .83f, size * .91f), 102);
            if (size > 1.4f && Mathf.Abs(x) < 55)
                Box(Obstacle("Boulder", p, yaw), Vector3.zero, new Vector3(.71f,.68f,.66f) * size);
        }

        void Woods()
        {
            // Seed each stand on a jittered grid. Keep sight lines through the
            // two village lanes and the river, opening up the north saddle.
            for (float z0 = -96; z0 < 150; z0 += 5.7f)
            for (float x0 = -112; x0 < 112; x0 += 5.7f)
            {
                float x = x0 + Range(-2.1f, 2.1f), z = z0 + Range(-2.1f, 2.1f);
                float ax = Mathf.Abs(x);
                if (Mathf.Abs(z - HemuValley.River(x)) < 11.5f) continue;
                if (ax < 19 && z > -17 && z < 86) continue;
                if (ax < 8 && z > 86 && z < 118) continue;
                bool near = ax < 55 && z > -35 && z < 85;
                float density = near && ax < 37 ? .38f : .71f;
                if (Range(0,1) > density) continue;
                bool occupied = false;
                foreach (House house in Houses)
                    if (house.Covers(x,z,2.7f)) { occupied = true; break; }
                if (occupied) continue;
                bool birch = random.Next(5) == 0;
                float height = birch ? Range(6.2f,10.5f) : Range(7.5f,14.5f);
                Tree(x,z,height,birch, !near && random.Next(3) == 0);
                if (!near) continue;
                if (random.Next(4) == 0) Rock(x + 1.12f, z - 1.45f, Range(.74f, 2.2f));
                if (random.Next(3) == 0)
                    Prop("Rowan", At(x - 1.04f,z + .68f), Range(0,360), Range(.8f,1.46f), 48, true);
            }
        }

        void Tree(float x, float z, float height, bool birch, bool extra = false)
        {
            Vector3 p = new Vector3(x, HemuValley.Height(x,z), z);
            float width = height * Range(.8f,1.11f);
            instances.Add(birch ? "Birch0" : "Spruce0", p, Range(0,360),
                new Vector3(width, height, width * Range(.94f,1.09f)), 178, extra);
            if (Mathf.Abs(x) > 55 || z < -35 || z > 85) return;
            var trunk = Obstacle("Trunk", p, 0).AddComponent<CapsuleCollider>();
            trunk.radius = width * (birch ? .019f : .024f);
            trunk.height = height * .79f;
            trunk.center = Vector3.up * (height * .36f);
            Drift(p, Range(0,360), Range(.68f,1.41f));
        }
    }
}
