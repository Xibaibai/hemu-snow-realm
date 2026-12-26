using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

namespace Hemu
{
    // The snow simulation owns the playable rectangle. This continuation of
    // its edge rises gently behind the village, leaving a saddle to the north.
    internal static class HemuValley
    {
        public static float River(float x) => 60 + Mathf.Sin(x * .08f) * 1.15f;

        public static float Height(float x, float z)
        {
            float edge = Mathf.Max(Mathf.Abs(x) - 55, Mathf.Abs(z - 25) - 60);
            if (edge <= 0) return 0;
            float ridge = Mathf.PerlinNoise(x * .026f + 61, z * .021f + 19);
            float rock = Mathf.PerlinNoise(x * .093f + 14, z * .085f + 3);
            float saddle = z > 85 ? Mathf.Lerp(.37f, 1, Mathf.Clamp01(Mathf.Abs(x) / 54)) : 1;
            float channel = Mathf.SmoothStep(0, 1, (Mathf.Abs(z - River(x)) - 9.2f) / 12);
            return edge * (.06f + ridge * .31f + rock * .12f) * saddle * channel;
        }

        public static Mesh Hills()
        {
            const int width = 121, depth = 121;
            var vertices = new Vector3[width * depth];
            var colors = new Color32[vertices.Length];
            var faces = new List<int>();
            for (int j = 0; j < depth; j++)
            for (int i = 0; i < width; i++)
            {
                float x = i * 2.5f - 150;
                float z = j * 2.5f - 125;
                int k = j * width + i;
                float h = Height(x, z);
                vertices[k] = new Vector3(x, h, z);
                float exposed = Mathf.SmoothStep(0, 1, (h - 6) / 18) *
                    Mathf.Clamp01(Mathf.Abs(Height(x + 1, z) - h) - .45f);
                colors[k] = Color.Lerp(new Color(.79f,.87f,.98f), new Color(.18f,.23f,.31f), exposed);
                if (i == 0 || j == 0 || (x > -55 && x <= 55 && z > -35 && z <= 85)) continue;
                Quad(faces, k - width - 1, k - 1, k, k - width);
            }
            var mesh = new Mesh { name = "Altai slopes", vertices = vertices, colors32 = colors };
            mesh.SetTriangles(faces, 0);
            mesh.RecalculateNormals();
            return mesh;
        }

        public static Mesh Ice()
        {
            const int count = 301;
            var vertices = new Vector3[count * 2];
            var uv = new Vector2[vertices.Length];
            var faces = new List<int>();
            for (int i = 0; i < count; i++)
            {
                float x = i - 150;
                for (int side = 0; side < 2; side++)
                {
                    float width = 8.25f + Mathf.PerlinNoise(x * .23f, 14.7f + side * 3) * .85f;
                    float z = River(x) + (2 * side - 1) * width;
                    vertices[2 * i + side] = new Vector3(x, .023f, z);
                    uv[2 * i + side] = new Vector2(x, side);
                }
                int k = i * 2;
                if (i > 0) Quad(faces, k - 2, k - 1, k + 1, k);
            }
            var mesh = new Mesh { name = "Hemu river", vertices = vertices, uv = uv };
            mesh.SetTriangles(faces, 0);
            return mesh;
        }

        static void Quad(List<int> faces, int a, int b, int c, int d)
        {
            faces.Add(a); faces.Add(b); faces.Add(c);
            faces.Add(a); faces.Add(c); faces.Add(d);
        }

        public static void Attach(Transform parent, Mesh mesh, Material material)
        {
            mesh.UploadMeshData(true);
            var go = new GameObject(mesh.name);
            go.transform.SetParent(parent, false);
            go.AddComponent<MeshFilter>().sharedMesh = mesh;
            var renderer = go.AddComponent<MeshRenderer>();
            renderer.sharedMaterial = material;
            renderer.shadowCastingMode = ShadowCastingMode.Off;
        }
    }
}
