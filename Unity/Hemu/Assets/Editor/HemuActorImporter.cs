using System;
using System.Linq;
using UnityEditor;
using UnityEditor.Animations;
using UnityEngine;
using UnityEngine.Rendering;
using Object = UnityEngine.Object;

namespace Hemu.Editor
{
    /// <summary>Builds the two in-place rigs from tools/unity/export_actors.py.</summary>
    public static class HemuActorImporter
    {
        const string Art = "Assets/Art/Actors";
        const string Generated = Art + "/Generated";
        const string Prefabs = "Assets/Resources/Actors";
        static readonly string[] Hero = "idle run slash1 slash2 slash3 dash jump ice fire storm hurt dead".Split(' ');
        static readonly string[] Wolf = "idle run attack hurt dead".Split(' ');

        public static void Prepare()
        {
            var shader = Shader.Find("Hemu/AlpineLit");
            if (!shader) throw new InvalidOperationException("Missing Hemu/AlpineLit shader.");
            if (!AssetDatabase.IsValidFolder(Generated)) AssetDatabase.CreateFolder(Art, "Generated");
            if (!AssetDatabase.IsValidFolder("Assets/Resources")) AssetDatabase.CreateFolder("Assets", "Resources");
            if (!AssetDatabase.IsValidFolder(Prefabs)) AssetDatabase.CreateFolder("Assets/Resources", "Actors");

            Import("Sword", null);
            Build("Hero", Hero, shader);
            Build("Wolf", Wolf, shader);
            AssetDatabase.SaveAssets();
        }

        static string Model(string name) => $"{Art}/{name}.fbx";

        static void Import(string name, string[] states)
        {
            var path = Model(name);
            var importer = AssetImporter.GetAtPath(path) as ModelImporter;
            if (!importer) throw new InvalidOperationException($"Missing actor model {path}.");
            importer.globalScale = 1;
            importer.useFileScale = true;
            importer.bakeAxisConversion = true;
            importer.preserveHierarchy = true;
            importer.importCameras = importer.importLights = false;
            importer.importNormals = ModelImporterNormals.Import;
            importer.materialImportMode = ModelImporterMaterialImportMode.ImportStandard;
            importer.materialLocation = ModelImporterMaterialLocation.InPrefab;
            importer.materialName = ModelImporterMaterialName.BasedOnMaterialName;
            importer.importAnimation = states != null;
            importer.animationType = states != null ? ModelImporterAnimationType.Generic : ModelImporterAnimationType.None;
            if (states != null)
            {
                // Keep the explicit FBX root, grip and unweighted bone nodes.
                // In particular, the full turns of dash/slash3 belong to hips.
                importer.avatarSetup = ModelImporterAvatarSetup.CreateFromThisModel;
                importer.optimizeGameObjects = false;
                importer.animationCompression = ModelImporterAnimationCompression.Off;
                importer.resampleCurves = true;
                var clips = importer.defaultClipAnimations;
                foreach (var clip in clips)
                {
                    clip.name = clip.takeName.Split('|').Last();
                    clip.loopTime = clip.name == "idle" || clip.name == "run";
                    clip.loopPose = false;
                    clip.keepOriginalOrientation = clip.keepOriginalPositionXZ = clip.keepOriginalPositionY = true;
                    clip.lockRootRotation = clip.lockRootPositionXZ = clip.lockRootHeightY = true;
                }
                if (clips.Length != states.Length || states.Except(clips.Select(c => c.name)).Any())
                    throw new InvalidOperationException($"Unexpected takes in {path}: {string.Join(", ", clips.Select(c => c.name))}");
                importer.clipAnimations = clips;
            }
            importer.SaveAndReimport();
        }

        static AnimatorController Controller(string name, string[] states)
        {
            // Keep generated GUIDs and state references stable on subsequent builds.
            var path = $"{Generated}/{name}.controller";
            var controller = AssetDatabase.LoadAssetAtPath<AnimatorController>(path);
            if (!controller) controller = AnimatorController.CreateAnimatorControllerAtPath(path);
            var machine = controller.layers[0].stateMachine;
            var clips = AssetDatabase.LoadAllAssetsAtPath(Model(name)).OfType<AnimationClip>()
                .Where(c => states.Contains(c.name) && !c.legacy && c.length > 0)
                .ToDictionary(c => c.name);
            for (var i = 0; i < states.Length; i++)
            {
                var key = states[i];
                if (!clips.TryGetValue(key, out var clip))
                    throw new InvalidOperationException($"Missing Generic animation {name}/{key}.");
                var state = machine.states.Select(c => c.state).FirstOrDefault(s => s.name == key);
                if (!state) state = machine.AddState(key, new Vector3(300 + i % 3 * 240, i / 3 * 72));
                state.motion = clip;
                if (key == "idle") machine.defaultState = state;
                EditorUtility.SetDirty(state);
            }
            // Gameplay supplies normalized time (including hit stop and reverse run).
            // Do not insert any transitions or exit times here.
            EditorUtility.SetDirty(machine);
            EditorUtility.SetDirty(controller);
            return controller;
        }

        static Transform Bone(GameObject actor, string name)
        {
            var bone = actor.GetComponentsInChildren<Transform>(true).FirstOrDefault(t => t.name == name);
            if (!bone) throw new InvalidOperationException($"Missing {actor.name} bone {name}.");
            return bone;
        }

        static void Build(string name, string[] states, Shader shader)
        {
            Import(name, states);
            var controller = Controller(name, states);
            var actor = Object.Instantiate(AssetDatabase.LoadAssetAtPath<GameObject>(Model(name)));
            try
            {
                actor.name = name;
                actor.transform.SetPositionAndRotation(Vector3.zero, Quaternion.identity);
                actor.transform.localScale = Vector3.one;
                var animator = actor.GetComponent<Animator>();
                if (!animator) animator = actor.AddComponent<Animator>();
                animator.runtimeAnimatorController = controller;
                animator.applyRootMotion = false;
                animator.cullingMode = AnimatorCullingMode.AlwaysAnimate;

                var skin = actor.GetComponentInChildren<SkinnedMeshRenderer>();
                if (!skin || !skin.sharedMesh.HasVertexAttribute(VertexAttribute.Color) || skin.bones.Length == 0)
                    throw new InvalidOperationException($"{name} lost vertex colors or skin weights during import.");
                if (name == "Hero")
                {
                    var grip = Bone(actor, "grip");
                    if (grip.parent.name != "handR" || Bone(actor, "tips").position.z >= 0 ||
                        Mathf.Abs(Bone(actor, "head").position.y - 1.615f) > .02f)
                        throw new InvalidOperationException("Check Hero bind pose, grip, units and +Z facing.");
                    // Align the blade with world up in the bind pose. The grip
                    // then supplies the complete authored wrist arc in every clip.
                    var sword = Object.Instantiate(AssetDatabase.LoadAssetAtPath<GameObject>(Model("Sword")), grip, false);
                    sword.name = "Sword";
                    sword.transform.localPosition = Vector3.zero;
                    sword.transform.rotation = Quaternion.identity;
                }
                else if (Bone(actor, "Wolf_head").position.z < .7f ||
                         Vector3.Distance(Bone(actor, "Wolf_body").position, Vector3.up * .84f) > .02f)
                    throw new InvalidOperationException("Check Wolf placement, units and +Z facing.");

                foreach (var renderer in actor.GetComponentsInChildren<Renderer>(true))
                {
                    renderer.sharedMaterials = renderer.sharedMaterials.Select(m => Surface(shader, m.name)).ToArray();
                    renderer.shadowCastingMode = ShadowCastingMode.On;
                    renderer.receiveShadows = true;
                }
                var output = $"{Prefabs}/{name}.prefab";
                PrefabUtility.SaveAsPrefabAsset(actor, output, out var saved);
                if (!saved) throw new InvalidOperationException($"Unable to save {output}.");
            }
            finally
            {
                Object.DestroyImmediate(actor);
            }
        }

        static Material Surface(Shader shader, string name)
        {
            var path = $"{Generated}/{name}.mat";
            var mat = AssetDatabase.LoadAssetAtPath<Material>(path);
            if (!mat)
            {
                mat = new Material(shader) { name = name };
                AssetDatabase.CreateAsset(mat, path);
            }
            mat.shader = shader;
            // Blender's Principled base colors are linear. Dye and Color
            // supply the original per-vertex gradients on the two skins.
            void Finish(float rough, float metal, Color? tint = null, float glow = 0)
            {
                var color = tint ?? Color.white;
                mat.SetColor("_BaseColor", color.gamma);
                mat.SetFloat("_Smoothness", 1 - rough);
                mat.SetFloat("_Metallic", metal);
                mat.SetFloat("_VertexColor", tint.HasValue ? 0 : 1);
                mat.SetColor("_EmissionColor", (tint ?? new Color(.06f, .78f, 1f)) * glow);
                mat.SetFloat("_Cull", (float)CullMode.Off);
            }
            switch (name)
            {
                case "Velvet and silk": Finish(.69f, .075f); break;
                case "Brushed champagne": Finish(.30f, .57f); break;
                case "Aquamarine": Finish(.19f, .17f, glow: .72f); break;
                case "Moonlit silver hair": Finish(.46f, .08f); break;
                case "Rose skin": Finish(.65f, 0); break;
                case "Hide": Finish(.51f, .23f); break;
                case "Inlay": Finish(.24f, .09f, glow: .62f); break;
                case "Glacial enamel": Finish(.29f, .48f, new Color(.045f, .1f, .3f)); break;
                case "Silver frost": Finish(.25f, .64f, new Color(.33f, .56f, .79f)); break;
                case "Azure seams": Finish(.24f, .25f, new Color(.015f, .62f, 1), 1.4f); break;
                case "Engraved gold": Finish(.24f, .72f, new Color(.72f, .4f, .095f)); break;
                case "Blue crystal steel": Finish(.18f, .53f, new Color(.025f, .25f, .73f), .24f); break;
                case "Luminous ice": Finish(.18f, .24f, new Color(.035f, .72f, 1), 1.3f); break;
                case "Wrapped leather": Finish(.72f, .12f, new Color(.045f, .018f, .035f)); break;
                case "Silver edges": Finish(.23f, .78f, new Color(.63f, .8f, .96f)); break;
                default: throw new InvalidOperationException($"Unknown actor material {name}.");
            }
            EditorUtility.SetDirty(mat);
            return mat;
        }
    }
}
