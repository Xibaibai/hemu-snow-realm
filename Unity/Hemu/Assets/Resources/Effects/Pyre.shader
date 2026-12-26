Shader "Hemu/Pyre"
{
    Properties { [NoScaleOffset] _Turbulence("Turbulence", 3D) = "white" {} }
    SubShader
    {
        Tags { "RenderPipeline"="UniversalPipeline" "RenderType"="Transparent" "Queue"="Transparent+12" }
        Pass
        {
            Tags { "LightMode"="SRPDefaultUnlit" }
            ZWrite Off
            Cull Back
            Blend One OneMinusSrcAlpha
            HLSLPROGRAM
            #pragma target 3.5
            #pragma multi_compile_local _ _LOW_COST
            #pragma vertex Vert
            #pragma fragment Frag
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
            TEXTURE3D(_Turbulence);
            SAMPLER(sampler_Turbulence);
            struct Input { float3 world : POSITION; float4 uv : TEXCOORD0; float4 box : COLOR; };
            struct Varying
            {
                float4 pos : SV_POSITION;
                float4 p : TEXCOORD0;
                float4 ray : TEXCOORD1;
            };
            Varying Vert(Input v)
            {
                Varying o;
                o.pos = TransformWorldToHClip(v.world);
                o.p = v.uv;
                o.ray = float4((v.world-GetCameraPositionWS())/v.box.xyz,v.box.w);
                return o;
            }

            // March only the intersection with the moving local volume. Integration
            // is front to back so cooler smoke can occlude the core from any angle.
            half4 Frag(Varying i) : SV_Target
            {
                #if defined(_LOW_COST)
                    const int steps = 7;
                #else
                    const int steps = 13;
                #endif
                float3 ray = normalize(i.ray.xyz);
                float3 exitPlane = (1.0 - sign(ray)*i.p.xyz)/max(abs(ray),1.e-5);
                float ds = min(exitPlane.x,min(exitPlane.y,exitPlane.z))/steps;
                float age = i.ray.w;
                float seed = i.p.w;
                float jitter = frac(52.982 * frac(dot(i.pos.xy,float2(.06711056,.00583715))));
                float3 p = i.p.xyz + (.27+.46*jitter)*ds*ray;
                float4 result = 0;
                float fade = 1 - smoothstep(.58,1,age);
                float3 scroll = float3(seed,-age*.94,.16*age);
                [loop]
                for (int k=0; k<steps; ++k)
                {
                    float3 noise = SAMPLE_TEXTURE3D_LOD(_Turbulence,sampler_Turbulence,
                        p*float3(.076,.062,.076)+scroll*.61,0).rgb - .5;
                    float3 fine = SAMPLE_TEXTURE3D_LOD(_Turbulence,sampler_Turbulence,
                        p*.151+noise*.061+scroll,0).rgb - .5;
                    float3 v = p + noise*.45 + fine*.21;
                    float radius = length(v.xz) * (1+.29*v.y);
                    float shape = 1 - length(float2(radius, v.y+.13));
                    float burn = shape + .49*noise.z + .35*fine.y - .53*age;
                    float hot = saturate(burn*1.5 - age*.31);
                    float3 fire = lerp(float3(.105,.049,.059),float3(1.31,.069,.004),
                        smoothstep(-.06,.28,hot));
                    fire += float3(1.76,.88,.018)*smoothstep(.28,.68,hot);
                    fire += float3(.75,1.32,.98)*smoothstep(.61,.91,hot);
                    float skin = smoothstep(0,.22,1-max(abs(p.x),max(abs(p.y),abs(p.z))));
                    float density = saturate(3.5*burn+.71)*skin*fade;
                    float opacity = 1 - exp2(-7.8*ds*density);
                    result += float4(fire,1)*opacity*(1-result.a);
                    if (result.a > .98) break;
                    p += ray*ds;
                }
                return result*smoothstep(.52,1.63,i.pos.w > 0 ? rcp(i.pos.w) : 0);
            }
            ENDHLSL
        }
    }
}
