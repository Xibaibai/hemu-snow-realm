Shader "Hemu/SpellLight"
{
    Properties { [NoScaleOffset] _Turbulence("Turbulence", 3D) = "white" {} }
    SubShader
    {
        Tags { "RenderPipeline"="UniversalPipeline" "RenderType"="Transparent" "Queue"="Transparent+20" }
        Pass
        {
            Tags { "LightMode"="SRPDefaultUnlit" }
            ZWrite Off
            Cull Off
            Blend One OneMinusSrcAlpha
            HLSLPROGRAM
            #pragma target 3.5
            #pragma vertex Vert
            #pragma fragment Frag
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"

            TEXTURE3D(_Turbulence);
            SAMPLER(sampler_Turbulence);
            struct Input { float3 world : POSITION; float4 uv : TEXCOORD0; half4 ink : COLOR; };
            struct Varying { float4 pos : SV_POSITION; float4 uv : TEXCOORD0; half4 ink : COLOR; };

            Varying Vert(Input v)
            {
                Varying o;
                o.pos = TransformWorldToHClip(v.world);
                o.uv = v.uv;
                o.ink = v.ink;
                o.ink.a *= smoothstep(.42, 1.8, o.pos.w);
                return o;
            }

            // Premultiplication gives the saturated rim enough opacity to read on
            // white snow while allowing the hot centre to drive HDR bloom.
            half4 Frag(Varying i) : SV_Target
            {
                float2 p = i.uv.xy;
                float style = i.uv.z, t = i.uv.w;
                half3 tint = i.ink.rgb;
                half a = saturate(i.ink.a);
                half d = abs(p.y);
                if (style < .5) // lightning and glyph strokes
                {
                    half core = exp2(-110 * d*d);
                    half border = exp2(-19 * d*d);
                    half halo = saturate(1-d);
                    return half4(tint*(.32*halo*halo + border) + core*1.85,
                        saturate(.23*halo + .93*border + core)) * a;
                }
                if (style < 1.5) // wind-carved edge, ragged trailing side
                {
                    float width = sqrt(saturate(4*p.x*(1-p.x)));
                    float y = p.y/(width+.025);
                    float2 grain = SAMPLE_TEXTURE3D(_Turbulence, sampler_Turbulence,
                        float3(.35*p.x - .52*t, .19*y + .03*sin(p.x*8+t*5), .1*t)).rg - .5;
                    float cut = y - .034*grain.x;
                    float wet = saturate(-cut*3);
                    float ink = saturate(1-abs(cut)*(cut>0?4.6:1.32) + wet*(grain.x+.58*grain.y));
                    float edge = exp2(-37*abs(cut));
                    half halo = saturate(1-d);
                    a *= smoothstep(0,.23,width)*smoothstep(0,.12,halo);
                    half3 c = tint*(.21*halo + ink*(.51+ink*.81)) + edge*2.25;
                    return half4(c, saturate(.13*halo + ink + edge)) * a;
                }
                float r2 = dot(p,p);
                if (style < 2.5) // fast embers
                {
                    half point = saturate(1-r2);
                    half spark = point*point*point;
                    return half4(tint*point + 1.4*spark*spark, point) * a;
                }
                if (style < 3.5) // contact flare
                {
                    half falloff = saturate(1-sqrt(r2));
                    half hot = falloff*falloff;
                    return half4(tint*(.68*hot + hot*hot) + 1.5*hot*hot*hot,.52*hot) * a;
                }
                if (style < 4.5) // hostile area, clock closes at impact
                {
                    float r = sqrt(r2);
                    float rim = 1-smoothstep(.015,.041,abs(r-.945));
                    float inner = 1-smoothstep(.005,.031,abs(r-.945*t));
                    float hazard = (1-smoothstep(.91,.96,r))*(.13+.27*t);
                    float colour = saturate(hazard + .83*rim + .52*inner*t);
                    return half4(tint*colour + .4*inner*t + .18*rim, colour)*a;
                }
                // Soft snow dust or cooling ash. Each puff has an independent phase.
                float2 curl = SAMPLE_TEXTURE3D(_Turbulence, sampler_Turbulence, float3(p*.084,t)).rg;
                half dust = saturate(1-r2) * saturate(.82 - r2 + .57*curl.x + .24*curl.y);
                return half4(tint*(.7+.47*curl.y),1)*dust*a;
            }
            ENDHLSL
        }
    }
}
