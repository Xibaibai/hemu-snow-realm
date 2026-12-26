using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

namespace Hemu
{
    // One retained CPU buffer and one draw call per material, even during a storm.
    // Positions are already in world space. The shaders transform them straight to clip space.
    internal sealed class EffectMesh
    {
        readonly List<Vector3> positions;
        readonly List<Vector4> parameters;
        readonly List<Color> colors;
        readonly List<int> indices;
        readonly Mesh mesh;
        readonly MeshRenderer renderer;
        readonly Material material;

        public EffectMesh(Transform parent, string name, int capacity, Texture3D noise)
        {
            positions = new List<Vector3>(capacity);
            parameters = new List<Vector4>(capacity);
            colors = new List<Color>(capacity);
            indices = new List<int>(capacity * 3);
            Shader shader = Resources.Load<Shader>("Effects/" + name);
            if (!shader || !shader.isSupported)
                throw new System.InvalidOperationException("Unsupported Hemu effect shader: " + name);
            material = new Material(shader) { name = name };
            material.SetTexture("_Turbulence", noise);
            mesh = new Mesh { name = name, indexFormat = IndexFormat.UInt32 };
            mesh.MarkDynamic();
            var go = new GameObject(name);
            go.transform.SetParent(parent, false);
            go.AddComponent<MeshFilter>().sharedMesh = mesh;
            renderer = go.AddComponent<MeshRenderer>();
            renderer.sharedMaterial = material;
            renderer.shadowCastingMode = ShadowCastingMode.Off;
            renderer.receiveShadows = false;
            renderer.lightProbeUsage = LightProbeUsage.Off;
            renderer.reflectionProbeUsage = ReflectionProbeUsage.Off;
            renderer.enabled = false;
        }

        public void Dispose()
        {
            Object.Destroy(mesh);
            Object.Destroy(material);
            if (renderer) Object.Destroy(renderer.gameObject);
        }

        public void SetPerformance(bool enabled)
        {
            if (enabled) material.EnableKeyword("_LOW_COST");
            else material.DisableKeyword("_LOW_COST");
        }

        public void Upload()
        {
            renderer.enabled = indices.Count > 0;
            if (!renderer.enabled) return;
            mesh.Clear(false);
            mesh.SetVertices(positions);
            mesh.SetUVs(0, parameters);
            mesh.SetColors(colors);
            mesh.SetTriangles(indices, 0, true);
            positions.Clear();
            parameters.Clear();
            colors.Clear();
            indices.Clear();
        }

        public void Vertex(Vector3 p, Color c, Vector4 uv)
        {
            positions.Add(p);
            colors.Add(c);
            parameters.Add(uv);
        }

        // Each quad is a strip composed of two pairs (a,b), (c,d).
        public void Join()
        {
            int start = positions.Count - 4;
            indices.Add(start);
            indices.Add(start + 1);
            indices.Add(start + 2);
            indices.Add(start + 2);
            indices.Add(start + 1);
            indices.Add(start + 3);
        }

        public void Pair(Vector3 a, Vector3 b, Color c, float u, float style, float phase, bool link)
        {
            Vertex(a, c, new Vector4(u, -1, style, phase));
            Vertex(b, c, new Vector4(u, 1, style, phase));
            if (link) Join();
        }

        public void Patch(Vector3 p, Vector3 du, Vector3 dv, Color c, float style, float phase)
        {
            Pair(p - du - dv, p - du + dv, c, -1, style, phase, false);
            Pair(p + du - dv, p + du + dv, c, 1, style, phase, true);
        }
    }
}
