using UnityEngine;
using UnityEngine.Rendering;
using Object = UnityEngine.Object;

namespace Hemu
{
    // Tiles duplicate their boundary vertices, never their source heights. The
    // one-sample halo makes the normals and collision edges meet across seams.
    internal sealed class HemuSnow
    {
        const int Size = 10, Cells = Size * SnowSurface.Scale, Side = Cells + 1;
        const int Columns = SnowSurface.Width / Cells, Rows = SnowSurface.Depth / Cells;
        const int Resolution = 256;
        const float Pixels = Resolution / (float)Size;
        static readonly int Marks = Shader.PropertyToID("_Tracks");
        readonly SnowSurface surface = new SnowSurface(HemuVillage.UnderFoundation);
        readonly Material snow;
        readonly Tile[] tiles = new Tile[Columns * Rows];
        readonly MaterialPropertyBlock properties = new MaterialPropertyBlock();
        // Shared scratch arrays: an impact updates a few nearby tiles, without
        // retaining a second CPU copy of every vertex in the valley.
        readonly Vector3[] positions = new Vector3[Side * Side], normals = new Vector3[Side * Side];
        readonly Color32[] tint = new Color32[Side * Side];

        sealed class Tile
        {
            public Mesh mesh;
            public MeshRenderer renderer;
            public MeshCollider collider;
            public byte[] ink;
            public Texture2D marks;
            public bool changed;
        }

        public HemuSnow(Transform parent)
        {
            snow = new Material(Shader.Find("Hemu/WindblownSnow"));
            snow.SetTexture("_Drift", Resources.Load<Texture2D>("Physical/SnowDrift"));
            var indices = new int[Cells * Cells * 6];
            var uv = new Vector2[Side * Side];
            int cursor = 0;
            for (int z = 0; z < Side; z++)
            for (int x = 0; x < Side; x++)
            {
                int i = x + z * Side;
                uv[i] = new Vector2(x, z) / Cells;
                if (x == Cells || z == Cells) continue;
                indices[cursor++] = i;
                indices[cursor++] = i + Side;
                indices[cursor++] = i + 1;
                indices[cursor++] = i + 1;
                indices[cursor++] = i + Side;
                indices[cursor++] = i + Side + 1;
            }

            for (int z = 0; z < Rows; z++)
            for (int x = 0; x < Columns; x++)
            {
                var go = new GameObject($"Drift {x}.{z}") { layer = 9 };
                go.transform.SetParent(parent, false);
                go.transform.localPosition = new Vector3(SnowSurface.X0 + x * Size, 0, SnowSurface.Z0 + z * Size);
                var t = tiles[x + z*Columns] = new Tile {
                    mesh = new Mesh { name = go.name },
                    renderer = go.AddComponent<MeshRenderer>(),
                    collider = go.AddComponent<MeshCollider>()
                };
                t.mesh.MarkDynamic();
                t.renderer.sharedMaterial = snow;
                t.renderer.shadowCastingMode = ShadowCastingMode.Off;
                t.collider.cookingOptions = MeshColliderCookingOptions.UseFastMidphase;
                go.AddComponent<MeshFilter>().sharedMesh = t.mesh;
                Refresh(x, z, indices, uv);
            }
        }

        void Refresh(int col, int row, int[] indices = null, Vector2[] uv = null)
        {
            var tile = tiles[col+row*Columns];
            const int stride = SnowSurface.Width+1;
            var data = surface.data;
            for (int z = 0; z < Side; z++)
            for (int x = 0; x < Side; x++)
            {
                int i = z * Side + x;
                int u = col*Cells+x, v = row*Cells+z;
                int j = u + v*stride;
                var d = data[j];
                positions[i] = new Vector3(x/(float)SnowSurface.Scale, d.height, z/(float)SnowSurface.Scale);
                float nx = data[u>0?j-1:j].height - data[u<SnowSurface.Width?j+1:j].height;
                float nz = data[v>0?j-stride:j].height - data[v<SnowSurface.Depth?j+stride:j].height;
                normals[i] = new Vector3(nx, 2f / SnowSurface.Scale, nz).normalized;
                tint[i] = new Color32(d.trail, d.dent, d.soot, d.ice);
            }
            tile.collider.sharedMesh = null;
            tile.mesh.vertices = positions;
            tile.mesh.normals = normals;
            tile.mesh.colors32 = tint;
            if (indices != null)
            {
                tile.mesh.uv = uv;
                tile.mesh.triangles = indices;
                tile.mesh.bounds = new Bounds(new Vector3(Size*.5f,0,Size*.5f),new Vector3(Size,2,Size));
            }
            tile.collider.sharedMesh = tile.mesh;
            if (tile.changed)
            {
                tile.marks.SetPixelData(tile.ink, 0);
                tile.marks.Apply(false, false);
                tile.changed = false;
            }
        }

        public void SetPerformance(bool fast) => snow.SetFloat("_Detail", fast ? 0 : 1);
        public float Height(Vector3 p) => surface.Height(p.x, p.z);

        public bool Stamp(Vector3 p, Vector3 direction, float power, float radius, string kind)
        {
            var f = new Vector2(direction.x,direction.z).normalized;
            if (f.sqrMagnitude < .5f) f = Vector2.up;
            if (!surface.Stamp(p.x, p.z, f.x, f.y, power, radius, kind)) return false;
            var at = new Vector2(p.x,p.z);
            if (kind == "step")
            {
                // A broad toe and narrower heel leave a short gap at the arch.
                Line(at + f*.011f, at + f*.127f, .084f, .79f);
                Line(at - f*.083f, at - f*.148f, .063f, .91f);
            }
            else if (kind == "slash1" || kind == "slash2" || kind == "slash3")
            {
                Vector2 side = new Vector2(f.y,-f.x), prev = at;
                for (int j = -10; j <= 10; j++)
                {
                    float t = j*.1f;
                    Vector2 q = at + radius*(side*t-f*(t*t*.28f));
                    if (j > -10) Line(prev,q,.028f+.024f*power,1-t*t*.82f);
                    prev = q;
                }
            }
            else
            {
                int rays = kind == "wolf" ? 4 : kind == "ice" ? 11 : 8;
                for (int i = 0; i < rays; i++)
                {
                    float a = 6.283f*i/rays + .26f*Mathf.Sin(i*32+p.x) + p.z;
                    var ray = new Vector2(Mathf.Cos(a),Mathf.Sin(a));
                    var tangent = new Vector2(ray.y,-ray.x);
                    Vector2 prev = at + ray*radius*.09f;
                    float reach = radius*(.82f+.23f*Mathf.Cos(i*17+p.z));
                    for (int j=1;j<=6;j++)
                    {
                        var q = at + ray*(reach*j/6) + tangent*(reach*.054f*Mathf.Sin(j*43+i*8));
                        Line(prev,q,.058f-j*.006f,1-j*.093f);
                        if (j == 3) Line(q,q+(ray+tangent*.88f)*reach*.22f,.022f,.58f);
                        prev = q;
                    }
                }
            }
            float span = radius*1.22f+.31f;
            int firstX = Mathf.Max(0, Mathf.FloorToInt((p.x-SnowSurface.X0-span)/Size));
            int lastX = Mathf.Min(Columns-1, Mathf.FloorToInt((p.x-SnowSurface.X0+span)/Size));
            int firstZ = Mathf.Max(0, Mathf.FloorToInt((p.z-SnowSurface.Z0-span)/Size));
            int lastZ = Mathf.Min(Rows-1, Mathf.FloorToInt((p.z-SnowSurface.Z0+span)/Size));
            for (int z = firstZ; z <= lastZ; z++)
            for (int x = firstX; x <= lastX; x++) Refresh(x,z);
            return true;
        }

        // Only allocate fine masks on visited tiles. A one-channel map is 64 KiB.
        void Line(Vector2 a, Vector2 b, float radius, float opacity)
        {
            Vector2 origin = new Vector2(SnowSurface.X0,SnowSurface.Z0);
            a = (a-origin)*Pixels;
            b = (b-origin)*Pixels;
            radius *= Pixels;
            Vector2 delta = b-a;
            float inv = 1/Mathf.Max(delta.sqrMagnitude,.001f);
            int minX = Mathf.Max(0,Mathf.FloorToInt(Mathf.Min(a.x,b.x)-radius-1));
            int minY = Mathf.Max(0,Mathf.FloorToInt(Mathf.Min(a.y,b.y)-radius-1));
            int maxX = Mathf.Min(Columns*Resolution-1,Mathf.CeilToInt(Mathf.Max(a.x,b.x)+radius+1));
            int maxY = Mathf.Min(Rows*Resolution-1,Mathf.CeilToInt(Mathf.Max(a.y,b.y)+radius+1));
            for (int y=minY; y<=maxY; y++)
            for (int x=minX; x<=maxX; x++)
            {
                Vector2 offset = new Vector2(x+.5f,y+.5f)-a;
                float d = (offset-delta*Mathf.Clamp01(Vector2.Dot(offset,delta)*inv)).magnitude;
                float ink = Mathf.Clamp01(radius+.55f-d)*opacity;
                if (ink <= 0 || !surface.CanMark(origin.x+x/Pixels,origin.y+y/Pixels)) continue;
                var tile = tiles[(y/Resolution)*Columns+x/Resolution];
                if (!tile.marks)
                {
                    tile.marks = new Texture2D(Resolution,Resolution,TextureFormat.R8,false,true) {
                        name = "Footsteps", wrapMode = TextureWrapMode.Clamp
                    };
                    tile.ink = new byte[Resolution*Resolution];
                    properties.SetTexture(Marks,tile.marks);
                    tile.renderer.SetPropertyBlock(properties);
                }
                int idx = (y%Resolution)*Resolution + x%Resolution;
                tile.ink[idx] = (byte)Mathf.Max(tile.ink[idx],ink*255);
                tile.changed = true;
            }
        }

        public void Dispose()
        {
            foreach (var tile in tiles)
            {
                if (tile.marks) Object.Destroy(tile.marks);
                Object.Destroy(tile.mesh);
            }
            Object.Destroy(snow);
        }
    }
}
