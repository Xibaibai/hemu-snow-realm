using System.IO;
using UnityEditor;
using UnityEngine;

namespace Hemu.Editor
{
    public static class HemuFractureImporter
    {
        const string Folder = "Assets/Resources/Physical/";

        public static void Prepare()
        {
            foreach (string name in new[] { "Larch", "SnowDrift" })
            {
                var importer = AssetImporter.GetAtPath(Folder + name + ".png") as TextureImporter;
                if (!importer) throw new FileNotFoundException("Run tools/unity/export_fracture.py before preparing " + name);
                bool snow = name == "SnowDrift";
                var wrap = snow ? TextureWrapMode.Repeat : TextureWrapMode.Clamp;
                if (importer.sRGBTexture == !snow && importer.wrapMode == wrap && importer.anisoLevel == 4 &&
                    importer.textureType == TextureImporterType.Default && importer.mipmapEnabled) continue;
                // SnowDrift encodes world-space x/z perturbations, decoded directly in the shader.
                importer.textureType = TextureImporterType.Default;
                importer.sRGBTexture = !snow;
                importer.wrapMode = wrap;
                importer.anisoLevel = 4;
                importer.mipmapEnabled = true;
                importer.SaveAndReimport();
            }
            Verify();
        }

        public static void Verify()
        {
            var cabin = AssetDatabase.LoadAssetAtPath<HemuLodge>(Folder + "Lodge.hemucabin");
            if (!cabin || cabin.parts.Length < 40) throw new InvalidDataException("Missing fractured log cabin.");
            int[] state = new int[cabin.parts.Length];
            void Visit(int index)
            {
                if (index < 0 || index >= state.Length || state[index] == 1)
                    throw new InvalidDataException("Broken lodge support graph.");
                if (state[index] == 2) return;
                state[index] = 1;
                var p = cabin.parts[index];
                if (!p.mesh || p.mesh.vertexCount < 3 || p.size.x <= 0 || p.size.y <= 0 || p.size.z <= 0 || p.toughness <= 0)
                    throw new InvalidDataException("Invalid lodge fragment " + index);
                foreach (var parent in p.supports) Visit(parent);
                state[index] = 2;
            }
            for (int i = 0; i < state.Length; i++) Visit(i);
            var field = new SnowSurface(null);
            float h = field.Height(0, 10);
            field.Stamp(0, 10, 1, 0, .8f, 2, "storm");
            if (field.Height(0, 10) >= h - .15f) throw new InvalidDataException("Storm did not compress snow.");
            for (int i = 0; i < 8; i++)
            {
                field.Stamp(0, 10, 1, 0, 1.3f, 4, "fire");
                field.Stamp(8, 10, 1, 0, 1.3f, 4, "fire");
            }
            if (field.Height(0, 10) < h - .551f || field.Height(8, 10) != 0)
                throw new InvalidDataException("Snow limits or foundation protection failed.");
            Debug.Log($"Hemu checked {state.Length} cabin pieces, supports, storm depth and protected foundation.");
        }
    }
}

