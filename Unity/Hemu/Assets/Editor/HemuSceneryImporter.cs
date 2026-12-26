using System;
using System.Collections.Generic;
using System.Linq;
using UnityEditor;
using UnityEngine;
using UnityEngine.Rendering;

namespace Hemu.Editor
{
    public static class HemuSceneryImporter
    {
        const string Folder = "Assets/Art/Scenery/";
        const string LibraryPath = Folder + "Resources/HemuScenerySet.asset";

        public static void Prepare()
        {
            EnsureFolder("Resources");
            EnsureFolder("Materials");
            var shader = Shader.Find("Hemu/AlpineLit");
            var iceShader = Shader.Find("Hemu/RiverIce");
            if (!shader || !iceShader)
                throw new InvalidOperationException("Missing AlpineLit or RiverIce shader.");

            var pine = Texture("Pine");
            Texture("Altai");
            var materials = new Dictionary<string, Material>();
            Material Surface(string name, Color tint, float smooth = .18f, float metal = 0,
                             Texture2D albedo = null, bool vertex = false, Color glow = default)
            {
                Material mat = Shared(name, shader);
                mat.enableInstancing = true;
                mat.SetTexture("_BaseMap", albedo);
                mat.SetColor("_BaseColor", tint);
                mat.SetColor("_EmissionColor", glow);
                mat.SetFloat("_Smoothness", smooth);
                mat.SetFloat("_Metallic", metal);
                mat.SetFloat("_VertexColor", vertex ? 1 : 0);
                // Foliage, reed blades and the underside of the roof use sheet geometry.
                bool sheet = name == "Paint" || name == "Forest" || name == "Snow";
                if (mat.HasProperty("_Cull"))
                    mat.SetFloat("_Cull", (float)(sheet ? CullMode.Off : CullMode.Back));
                EditorUtility.SetDirty(mat);
                materials.Add(name, mat);
                return mat;
            }
            Surface("Pine", new Color(.95f,.87f,.79f), albedo:pine);
            Surface("TintedPine", new Color(.99f,.93f,.90f), albedo:pine, vertex:true);
            Surface("EndGrain", Color.white, albedo:Texture("EndGrain"));
            Surface("Cedar", new Color(.82f,.72f,.58f));
            Surface("Snow", new Color(.94f,.972f,1f), .12f);
            Surface("Stone", new Color(.47f,.49f,.54f));
            Surface("Granite", new Color(.94f,.98f,1f), albedo:Texture("Granite"));
            Surface("Iron", new Color(.24f,.27f,.32f), .42f, .62f);
            Surface("Brass", new Color(.96f,.68f,.23f), .57f, .58f);
            Surface("Glass", new Color(1f,.64f,.25f), .48f, glow:new Color(1.25f,.75f,.30f));
            Surface("Silk", new Color(.98f,.14f,.055f), .38f, vertex:true, glow:new Color(.92f,.14f,.045f));
            Surface("Larch", Color.white, albedo:Texture("Larch"), vertex:true);
            Surface("Paint", Color.white, vertex:true);
            Surface("Forest", Color.white, .08f, vertex:true);

            var ice = Shared("Ice", iceShader);
            ice.SetTexture("_IceNormal", Texture("IceNormal"));
            EditorUtility.SetDirty(ice);
            var parts = new List<HemuScenerySet.Part>();
            foreach (var file in new[] { "Cabin", "Boulders", "VillageProps", "Forest", "Dressing" })
            {
                string path = Folder + file + ".fbx";
                var settings = (ModelImporter)AssetImporter.GetAtPath(path);
                if (!settings) throw new InvalidOperationException($"Run export_scenery.py to create {path}.");
                settings.materialImportMode = ModelImporterMaterialImportMode.None;
                settings.importAnimation = settings.importBlendShapes = false;
                settings.importCameras = settings.importLights = false;
                settings.animationType = ModelImporterAnimationType.None;
                settings.bakeAxisConversion = settings.useFileScale = true;
                settings.globalScale = 1;
                settings.importNormals = ModelImporterNormals.Import;
                settings.importTangents = ModelImporterTangents.None;
                settings.isReadable = false;
                Refresh(path);
                foreach (var mesh in AssetDatabase.LoadAllAssetsAtPath(path).OfType<Mesh>().OrderBy(m => m.name))
                {
                    int split = mesh.name.IndexOf("__", StringComparison.Ordinal);
                    if (split < 1 || mesh.subMeshCount != 1 || mesh.vertexCount == 0)
                        throw new InvalidOperationException($"Unexpected scenery mesh in {path}: {mesh.name}");
                    var mat = materials[mesh.name.Substring(split + 2)];
                    if (mat.GetFloat("_VertexColor") > .5f && !mesh.HasVertexAttribute(VertexAttribute.Color))
                        throw new InvalidOperationException($"Missing FBX colors on {mesh.name}");
                    if (mat.GetTexture("_BaseMap") && !mesh.HasVertexAttribute(VertexAttribute.TexCoord0))
                        throw new InvalidOperationException($"Missing FBX UVs on {mesh.name}");
                    parts.Add(new HemuScenerySet.Part {
                        model = mesh.name.Substring(0, split), mesh = mesh, material = mat
                    });
                }
            }
            Bounds BoundsOf(string name) => parts.Single(p => p.mesh.name == name).mesh.bounds;
            if (parts.Count != 39 || Mathf.Abs(BoundsOf("Spruce0__Forest").size.y - 1.07f) > .03f ||
                Mathf.Abs(BoundsOf("Bridge__TintedPine").size.z - 21.23f) > .25f)
                throw new InvalidOperationException("Check scenery FBX model count, Y-up conversion and metre scale.");
            var library = AssetDatabase.LoadAssetAtPath<HemuScenerySet>(LibraryPath);
            if (!library)
            {
                library = ScriptableObject.CreateInstance<HemuScenerySet>();
                AssetDatabase.CreateAsset(library, LibraryPath);
            }
            library.parts = parts.ToArray();
            library.ice = ice;
            library.foothills = materials["Paint"];
            // Orient the porch along local +Z and the lantern arm along -X after FBX handedness conversion.
            library.cabinYaw = BoundsOf("Cabin__Pine").center.z < 0 ? 180 : 0;
            library.lanternYaw = BoundsOf("Lantern__Silk").center.x > 0 ? 180 : 0;
            EditorUtility.SetDirty(library);
            AssetDatabase.SaveAssets();
            Debug.Log($"Hemu village prepared {parts.Count} shared meshes and {materials.Count + 1} materials.");
        }

        static void EnsureFolder(string folder)
        {
            if (!AssetDatabase.IsValidFolder(Folder + folder))
                AssetDatabase.CreateFolder(Folder.TrimEnd('/'), folder);
        }

        static void Refresh(string path)
        {
            if (AssetDatabase.WriteImportSettingsIfDirty(path))
                AssetDatabase.ImportAsset(path, ImportAssetOptions.ForceSynchronousImport);
        }

        static Material Shared(string name, Shader shader)
        {
            string path = Folder + "Materials/" + name + ".mat";
            var material = AssetDatabase.LoadAssetAtPath<Material>(path);
            if (!material)
            {
                material = new Material(shader);
                AssetDatabase.CreateAsset(material, path);
            }
            material.shader = shader;
            return material;
        }

        static Texture2D Texture(string name)
        {
            string path = Folder + name + ".png";
            var settings = (TextureImporter)AssetImporter.GetAtPath(path);
            if (!settings) throw new InvalidOperationException($"Missing scenery map {path}");
            bool atlas = name == "Altai";
            settings.textureType = TextureImporterType.Default;
            settings.sRGBTexture = name != "IceNormal";
            settings.mipmapEnabled = !atlas;
            settings.wrapMode = atlas ? TextureWrapMode.Clamp : TextureWrapMode.Repeat;
            settings.alphaIsTransparency = atlas;
            settings.maxTextureSize = atlas ? 2048 : 512;
            settings.npotScale = TextureImporterNPOTScale.None;
            settings.anisoLevel = atlas ? 1 : 4;
            settings.textureCompression = atlas ? TextureImporterCompression.CompressedHQ : TextureImporterCompression.Compressed;
            Refresh(path);
            return AssetDatabase.LoadAssetAtPath<Texture2D>(path);
        }
    }
}
