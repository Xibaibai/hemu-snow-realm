Shader "Hemu/RiverIce"
{
    Properties
    {
        _IceNormal ("Glacier striations", 2D) = "gray" {}
    }
    SubShader
    {
        Tags { "RenderPipeline"="UniversalPipeline" "RenderType"="Opaque" "Queue"="Geometry" }
        Pass
        {
            Tags { "LightMode"="UniversalForward" }
            HLSLPROGRAM
            #pragma vertex Vert
            #pragma fragment Frag
            #pragma multi_compile_fog
            #pragma multi_compile _ _MAIN_LIGHT_SHADOWS _MAIN_LIGHT_SHADOWS_CASCADE
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Lighting.hlsl"
            TEXTURE2D(_IceNormal);
            SAMPLER(sampler_IceNormal);

            struct InVertex
            {
                float4 positionOS : POSITION;
                float2 uv : TEXCOORD0;
            };
            struct Surface
            {
                float4 positionCS : SV_POSITION;
                float3 positionWS : TEXCOORD0;
                float2 uv : TEXCOORD1;
                half fog : TEXCOORD2;
            };
            Surface Vert(InVertex v)
            {
                Surface o;
                o.positionWS = TransformObjectToWorld(v.positionOS.xyz);
                o.positionCS = TransformWorldToHClip(o.positionWS);
                o.uv = v.uv;
                o.fog = ComputeFogFactor(o.positionCS.z);
                return o;
            }
            half4 Frag(Surface i) : SV_Target
            {
                float2 uv = i.positionWS.xz;
                half2 grooves = SAMPLE_TEXTURE2D(_IceNormal, sampler_IceNormal, uv * .132).rg - .5h;
                half2 current = SAMPLE_TEXTURE2D(_IceNormal, sampler_IceNormal,
                    float2(uv.x + .24 * uv.y - _Time.y * .18, uv.y) * .065).rg - .5h;
                half2 slope = grooves * .24h + current * .12h;
                half3 N = normalize(half3(slope.x, 1, slope.y));
                half3 V = GetWorldSpaceNormalizeViewDir(i.positionWS);
                Light sun = GetMainLight(TransformWorldToShadowCoord(i.positionWS));
                half3 H = SafeNormalize(sun.direction + V);
                half glint = pow(saturate(dot(N,H)), 170.h);
                half fresnel = pow(1.h - saturate(dot(N,V)), 4.h);
                half bank = smoothstep(.61h, .99h, abs(i.uv.y * 2 - 1) + grooves.y * .32h);
                half3 ice = lerp(half3(.029h,.235h,.32h), half3(.21h,.58h,.65h), bank);
                ice += .08h * current.y + .047h * grooves.y;
                half3 color = lerp(ice, half3(.60h,.79h,.93h), .77h * fresnel);
                color = lerp(color, half3(.76h,.89h,.95h), bank * bank * .78h);
                color *= .66h + .34h * sun.shadowAttenuation;
                color += sun.color * sun.shadowAttenuation * glint * .85h;
                return half4(MixFog(color, i.fog), 1);
            }
            ENDHLSL
        }
    }
}
