using UnityEngine;

namespace Hemu
{
    /// <summary>Blender-authored parts, indexed in the same order as their support graph.</summary>
    public sealed class HemuLodge : ScriptableObject
    {
        [System.Serializable]
        public sealed class Part
        {
            public Mesh mesh;
            public Vector3 center, size;
            public float angle, toughness;
            public int[] supports;
        }

        public Part[] parts;
    }
}
