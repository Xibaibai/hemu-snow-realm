using System;
using System.IO;
using System.Text;
using UnityEditor;
using UnityEditor.AssetImporters;
using UnityEngine;

namespace Hemu.Editor
{
    /// <summary>Only the imported native meshes and support graph are included in builds.</summary>
    [ScriptedImporter(1, "hemucabin")]
    public sealed class LodgeImporter : ScriptedImporter
    {
        public override void OnImportAsset(AssetImportContext context)
        {
            using var reader = new BinaryReader(File.OpenRead(context.assetPath));
            if (Encoding.ASCII.GetString(reader.ReadBytes(4)) != "LOG2")
                throw new InvalidDataException("Regenerate Lodge with tools/unity/export_fracture.py.");
            var cabin = ScriptableObject.CreateInstance<HemuLodge>();
            cabin.name = "Lodge";
            cabin.parts = new HemuLodge.Part[reader.ReadInt32()];
            for (int i = 0; i < cabin.parts.Length; i++)
            {
                var mesh = new Mesh { name = Encoding.ASCII.GetString(reader.ReadBytes(reader.ReadByte())) };
                var part = cabin.parts[i] = new HemuLodge.Part {
                    mesh = mesh, center = ReadVector(reader), size = ReadVector(reader),
                    angle = reader.ReadSingle(), toughness = reader.ReadSingle(),
                    supports = new int[reader.ReadInt32()]
                };
                for (int j = 0; j < part.supports.Length; j++)
                    part.supports[j] = reader.ReadInt32();
                int count = reader.ReadInt32();
                var positions = new Vector3[count];
                var normals = new Vector3[count];
                var uv = new Vector2[count];
                var colors = new Color32[count];
                for (int j = 0; j < count; j++)
                {
                    positions[j] = ReadVector(reader);
                    normals[j] = ReadVector(reader);
                    uv[j] = new Vector2(reader.ReadSingle(), reader.ReadSingle());
                    colors[j] = new Color32(reader.ReadByte(), reader.ReadByte(), reader.ReadByte(), reader.ReadByte());
                }
                mesh.vertices = positions;
                mesh.normals = normals;
                mesh.uv = uv;
                mesh.colors32 = colors;
                for (int section = 0; section < 2; section++)
                {
                    int length = reader.ReadInt32();
                    if (length == 0) continue;
                    int[] indices = new int[length];
                    for (int j = 0; j < length; j++) indices[j] = reader.ReadUInt16();
                    mesh.subMeshCount = section + 1;
                    mesh.SetTriangles(indices, section);
                }
                context.AddObjectToAsset(mesh.name, mesh);
            }
            if (reader.BaseStream.Position != reader.BaseStream.Length) throw new InvalidDataException("Unexpected lodge data.");
            context.AddObjectToAsset("Lodge", cabin);
            context.SetMainObject(cabin);
        }

        static Vector3 ReadVector(BinaryReader r) => new Vector3(r.ReadSingle(), r.ReadSingle(), r.ReadSingle());
    }
}
