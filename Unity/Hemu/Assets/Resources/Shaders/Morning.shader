Shader "Hemu/AltaiMorning"
{
    Properties { _Mountains("Four horizon strips", 2D) = "black" {} }
    SubShader
    {
        Tags { "RenderPipeline"="UniversalPipeline" "Queue"="Background" "RenderType"="Background" "PreviewType"="Skybox" }
        Cull Off ZWrite Off
        Pass
        {
            HLSLPROGRAM
            #pragma vertex Vert
            #pragma fragment Frag
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
            TEXTURE2D(_Mountains);
            SAMPLER(sampler_Mountains);
            float3 _HemuSun;
            struct Out { float4 pos:SV_POSITION; float3 dir:TEXCOORD0; };
            Out Vert(float3 p:POSITION)
            {
                Out o;
                o.dir = p;
                o.pos = TransformObjectToHClip(p);
                return o;
            }
            float Hash(float2 p)
            {
                float3 a = frac(p.xyx * .1031);
                a += dot(a,a.yzx + 33.33);
                return frac((a.x+a.y)*a.z);
            }
            float Noise(float2 p)
            {
                float2 f = frac(p);
                f = f*f*(3-2*f);
                float2 b = floor(p);
                return lerp(lerp(Hash(b),Hash(b+float2(1,0)),f.x),
                            lerp(Hash(b+float2(0,1)),Hash(b+1),f.x),f.y);
            }
            half4 Frag(Out i):SV_Target
            {
                float3 d = normalize(i.dir);
                float sun = saturate(dot(d,_HemuSun));
                float h = asin(clamp(d.y,-1,1));
                float3 haze = unity_FogColor.rgb;
                float3 sky = lerp(haze, float3(.095,.29,.61), smoothstep(-.06,.87,h));
                float2 p = d.xz * float2(2,4.5) / max(.09,d.y) + _Time.y * float2(.009,.002);
                float cloud = .56*Noise(p) + .29*Noise(p*2.3) + .15*Noise(p*5.9);
                sky = lerp(sky,float3(1.04,1.04,1.08),smoothstep(.49,.79,cloud)*smoothstep(.05,.38,h)*.69);
                sky += float3(1,.70,.38) * (.25*pow(sun,7) + .75*pow(sun,120) + 4*smoothstep(.99984,.99995,sun));
                float u = frac(atan2(d.x,d.z)/6.2831853+.625)*4;
                float v = clamp(h*3.3953,.002,.998);
                float4 rock = SAMPLE_TEXTURE2D(_Mountains,sampler_Mountains,float2(frac(u),(floor(u)+v)*.25));
                sky = lerp(sky,rock.rgb,rock.a*(1-smoothstep(.280,.294,h))*smoothstep(-.012,.02,h));
                return half4(sky,1);
            }
            ENDHLSL
        }
    }
}
