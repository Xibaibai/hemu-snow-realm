using UnityEngine;

namespace Hemu
{
    internal static class Arena
    {
        const int Solids = 1 << 8;
        const float Skin = .015f;

        public static Vector3 Flat(Vector3 vector) => new Vector3(vector.x, 0, vector.z);

        public static Vector3 Bounds(Vector3 point) => new Vector3(
            Mathf.Clamp(point.x, -55, 55), point.y, Mathf.Clamp(point.z, -35, 85));

        public static bool Blocked(Vector3 from, Vector3 to, out RaycastHit hit) =>
            Physics.Linecast(from, to, out hit, Solids, QueryTriggerInteraction.Ignore);

        // Sweep first, then slide along the first wall. A second contact stops
        // the displacement at corners, including during the peak of a dash.
        public static Vector3 Slide(Vector3 at, Vector3 delta, float radius, float height)
        {
            delta.y = 0;
            for (int pass = 0; pass < 2; ++pass)
            {
                float distance = delta.magnitude;
                if (distance < .00001f) break;
                Vector3 direction = delta / distance;
                Vector3 foot = at + Vector3.up * (radius + .1f);
                Vector3 head = at + Vector3.up * Mathf.Max(radius + .1f, height - radius);
                if (!Physics.CapsuleCast(foot, head, radius, direction, out var hit, distance + Skin,
                        Solids, QueryTriggerInteraction.Ignore))
                    return Bounds(at + delta);

                float allowed = Mathf.Max(0, hit.distance - Skin);
                at += direction * allowed;
                Vector3 normal = Flat(hit.normal).normalized;
                if (normal.sqrMagnitude < .01f) break;
                delta = Vector3.ProjectOnPlane(direction * (distance - allowed), normal);
            }
            return Bounds(at);
        }

        public static bool BladeContact(Vector3 origin, Vector3 forward, bool spin,
            out Vector3 point, out Vector3 direction)
        {
            float cost = float.MaxValue;
            point = origin;
            direction = forward;
            int samples = spin ? 8 : 4;
            for (int i = -samples; i <= samples; ++i)
            {
                Vector3 ray = Quaternion.Euler(0, i * (spin ? 22.5f : 15), 0) * forward;
                Vector3 end = origin + ray * (spin ? 3.65f : 3.05f) - Vector3.up * .12f;
                if (!Blocked(origin, end, out var hit)) continue;
                float score = hit.distance + Mathf.Abs(i) * .12f;
                if (score >= cost) continue;
                cost = score;
                point = hit.point;
                direction = ray;
            }
            return cost < float.MaxValue;
        }
    }
}
