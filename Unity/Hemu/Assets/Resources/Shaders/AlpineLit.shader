Shader "Hemu/AlpineLit"
{
    Properties
    {
        [MainTexture] _BaseMap("Surface", 2D) = "white" {}
        [MainColor] _BaseColor("Tint", Color) = (1,1,1,1)
        _VertexColor("Vertex pigment", Range(0,1)) = 0
        _Metallic("Metal", Range(0,1)) = 0
        _Smoothness("Gloss", Range(0,1)) = 0.28
        [HDR] _EmissionColor("Light", Color) = (0,0,0,0)
        [Enum(UnityEngine.Rendering.CullMode)] _Cull("Culling", Float) = 2
    }
    SubShader
    {
        Tags { "RenderPipeline"="UniversalPipeline" "RenderType"="Opaque" "Queue"="Geometry" }
        Cull [_Cull]
        HLSLINCLUDE
        #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
        CBUFFER_START(UnityPerMaterial)
            float4 _BaseMap_ST;
            half4 _BaseColor, _EmissionColor;
            half _VertexColor, _Metallic, _Smoothness, _Cull;
        CBUFFER_END
        struct Geo
        {
            float4 pos : POSITION;
            float3 normal : NORMAL;
            float2 uv : TEXCOORD0;
            half4 color : COLOR;
            UNITY_VERTEX_INPUT_INSTANCE_ID
        };
        ENDHLSL

        Pass
        {
            Name "Mountain daylight"
            Tags { "LightMode"="UniversalForwardOnly" }
            HLSLPROGRAM
            #pragma target 3.5
            #pragma vertex Vertex
            #pragma fragment Shade
            #pragma multi_compile_instancing
            #pragma multi_compile_fog
            #pragma multi_compile _ _MAIN_LIGHT_SHADOWS _MAIN_LIGHT_SHADOWS_CASCADE
            #pragma multi_compile_fragment _ _SHADOWS_SOFT _SHADOWS_SOFT_LOW _SHADOWS_SOFT_MEDIUM _SHADOWS_SOFT_HIGH
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Lighting.hlsl"
            TEXTURE2D(_BaseMap);
            SAMPLER(sampler_BaseMap);
            float4 _HemuPulse, _HemuPulseColor;
            struct Vary
            {
                float4 clip : SV_POSITION;
                float3 world : TEXCOORD0;
                half3 normal : TEXCOORD1;
                float2 uv : TEXCOORD2;
                half4 tintFog : TEXCOORD3;
            };
            Vary Vertex(Geo i)
            {
                UNITY_SETUP_INSTANCE_ID(i);
                Vary o;
                o.world = TransformObjectToWorld(i.pos.xyz);
                o.clip = TransformWorldToHClip(o.world);
                o.normal = TransformObjectToWorldNormal(i.normal);
                o.uv = TRANSFORM_TEX(i.uv, _BaseMap);
                o.tintFog = half4(lerp(1.0h.xxx, i.color.rgb, _VertexColor) * _BaseColor.rgb, ComputeFogFactor(o.clip.z));
                return o;
            }
            half4 Shade(Vary i, FRONT_FACE_TYPE front : FRONT_FACE_SEMANTIC) : SV_Target
            {
                half3 n = normalize(i.normal) * IS_FRONT_VFACE(front, 1.0h, -1.0h);
                half3 v = GetWorldSpaceNormalizeViewDir(i.world);
                half3 base = SAMPLE_TEXTURE2D(_BaseMap, sampler_BaseMap, i.uv).rgb * i.tintFog.rgb;
                Light key = GetMainLight(TransformWorldToShadowCoord(i.world));
                half3 l = key.direction;
                half ndv = saturate(dot(n, v));
                half ndl = saturate(dot(n, l));
                half gloss = saturate(_Smoothness);
                half rim = Pow4(1 - ndv);
                half3 f0 = lerp(0.038h.xxx, base, _Metallic);
                half3 direct = key.color * (ndl * key.shadowAttenuation);
                half3 sky = lerp(half3(.22,.26,.31), half3(.39,.51,.69), n.y * .5h + .5h);
                half spec = pow(saturate(dot(n, SafeNormalize(l+v))), exp2(3.2h + 5.4h * gloss));
                half3 reflected = lerp(half3(.13,.18,.25), half3(.69,.82,1), saturate(reflect(-v,n).y * 1.7h + .45h));
                half3 col = base * (sky + direct) * (1.0h - .89h * _Metallic);
                col += f0 * direct * spec * (1.4h + 7.0h * gloss);
                col += reflected * (f0 * gloss + rim * (.05h + .19h * gloss));
                float3 d = _HemuPulse.xyz - i.world;
                float d2 = dot(d,d);
                half fade = saturate(1 - d2 * _HemuPulse.w);
                col += base * _HemuPulseColor.rgb * fade * fade * (.3h + .7h*saturate(dot(n,d)*rsqrt(d2+.01)));
                return half4(MixFog(col + _EmissionColor.rgb, i.tintFog.a), 1);
            }
            ENDHLSL
        }
        Pass
        {
            Name "ShadowCaster"
            Tags { "LightMode"="ShadowCaster" }
            ColorMask 0
            ZWrite On
            HLSLPROGRAM
            #pragma vertex Shadow
            #pragma fragment Frag
            #pragma multi_compile_instancing
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Shadows.hlsl"
            float3 _LightDirection;
            float4 Shadow(Geo i) : SV_POSITION
            {
                UNITY_SETUP_INSTANCE_ID(i);
                float3 n = TransformObjectToWorldNormal(i.normal);
                float3 p = TransformObjectToWorld(i.pos.xyz);
                float4 clip = TransformWorldToHClip(ApplyShadowBias(p, n, _LightDirection));
                #if UNITY_REVERSED_Z
                    clip.z = min(clip.z, clip.w * UNITY_NEAR_CLIP_VALUE);
                #else
                    clip.z = max(clip.z, clip.w * UNITY_NEAR_CLIP_VALUE);
                #endif
                return clip;
            }
            half4 Frag() : SV_Target { return 0; }
            ENDHLSL
        }
        Pass
        {
            Name "DepthOnly"
            Tags { "LightMode"="DepthOnly" }
            ZWrite On
            ColorMask R
            HLSLPROGRAM
            #pragma multi_compile_instancing
            #pragma vertex Depth
            #pragma fragment Frag
            float4 Depth(Geo i) : SV_POSITION
            {
                UNITY_SETUP_INSTANCE_ID(i);
                return TransformObjectToHClip(i.pos.xyz);
            }
            half Frag(float4 p : SV_POSITION) : SV_Target { return p.z; }
            ENDHLSL
        }
    }
}
