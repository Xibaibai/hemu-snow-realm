using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

namespace Hemu
{
    // Cull the individual placements first. Unity otherwise culls a GPU instance
    // batch as a single, village-sized bounding box, including the hidden trees.
    internal sealed class VillageInstances
    {
        sealed class Model
        {
            public readonly List<HemuScenerySet.Part> parts = new List<HemuScenerySet.Part>();
            public readonly List<Matrix4x4> visible = new List<Matrix4x4>();
            public Bounds bounds;
            public Model[] levels;
            public bool casts = true;

            public void Render(Camera camera)
            {
                if (visible.Count == 0) return;
                foreach (var part in parts)
                {
                    var draw = new RenderParams(part.material)
                    {
                        camera = camera, layer = 8,
                        shadowCastingMode = casts ? ShadowCastingMode.On : ShadowCastingMode.Off,
                        receiveShadows = true, lightProbeUsage = LightProbeUsage.Off
                    };
                    // A standard matrix and its inverse fit 511 instances per constant buffer.
                    for (int i = 0; i < visible.Count; i += 511)
                        Graphics.RenderMeshInstanced(draw, part.mesh, 0, visible, Mathf.Min(511, visible.Count - i), i);
                }
                visible.Clear();
            }
        }

        struct Placement
        {
            public Model model;
            public Matrix4x4 matrix;
            public Bounds bounds;
            public float rangeSquared;
            public bool extra;
        }

        readonly Dictionary<string, Model> models = new Dictionary<string, Model>();
        readonly List<Placement> placements = new List<Placement>();
        readonly Plane[] planes = new Plane[6];

        public VillageInstances(HemuScenerySet set)
        {
            foreach (var part in set.parts)
            {
                if (!models.TryGetValue(part.model, out var model))
                {
                    model = new Model { bounds = part.mesh.bounds };
                    models.Add(part.model, model);
                }
                model.parts.Add(part);
                model.bounds.Encapsulate(part.mesh.bounds);
            }
            foreach (string tree in new[] { "Birch", "Spruce" })
            {
                models[tree + "0"].levels = new[] {
                    models[tree + "0"], models[tree + "1"], models[tree + "2"], models[tree + "3"]
                };
                models[tree + "2"].casts = models[tree + "3"].casts = false;
            }
            models["Reeds"].casts = models["Drift"].casts = false;
        }

        public void Add(string id, Vector3 position, float yaw, Vector3 scale, float range, bool extra = false)
        {
            Model model = models[id];
            var matrix = Matrix4x4.TRS(position, Quaternion.Euler(0, yaw, 0), scale);
            Vector3 size = Vector3.Scale(model.bounds.size, scale);
            float radius = Mathf.Sqrt(size.x * size.x + size.z * size.z);
            // Include adjacent casters just outside the camera frustum.
            float span = radius + Mathf.Min(5, size.y);
            var bounds = new Bounds(matrix.MultiplyPoint3x4(model.bounds.center), new Vector3(span, size.y, span));
            placements.Add(new Placement {
                model = model, matrix = matrix, bounds = bounds, rangeSquared = range * range, extra = extra
            });
        }

        public void Render(Camera camera, bool performance)
        {
            GeometryUtility.CalculateFrustumPlanes(camera, planes);
            Vector3 eye = camera.transform.position;
            float range = performance ? .65f : 1;
            foreach (var item in placements)
            {
                if (performance && item.extra) continue;
                float distanceSquared = (item.bounds.center - eye).sqrMagnitude;
                if (distanceSquared > range * item.rangeSquared ||
                    !GeometryUtility.TestPlanesAABB(planes, item.bounds)) continue;
                Model model = item.model;
                if (model.levels != null)
                {
                    float factor = (.54f + item.bounds.size.y * .047f) * (performance ? .63f : 1);
                    float d = distanceSquared / (factor * factor);
                    model = model.levels[d < 169 ? 0 : d < 784 ? 1 : d < 2916 ? 2 : 3];
                }
                model.visible.Add(item.matrix);
            }
            foreach (Model model in models.Values) model.Render(camera);
        }
    }
}
