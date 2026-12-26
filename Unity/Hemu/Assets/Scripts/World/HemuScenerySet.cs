using UnityEngine;

namespace Hemu
{
    // Shared imported subassets. No prefab or per-instance mesh copies are required.
    public sealed class HemuScenerySet : ScriptableObject
    {
        [System.Serializable]
        public struct Part
        {
            public string model;
            public Mesh mesh;
            public Material material;
        }

        public Part[] parts;
        public Material foothills;
        public Material ice;
        public float cabinYaw;
        public float lanternYaw;
    }
}
