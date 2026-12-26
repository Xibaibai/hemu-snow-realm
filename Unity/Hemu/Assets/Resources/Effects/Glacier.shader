Shader "Hemu/Glacier"
{
    Properties { [NoScaleOffset] _Turbulence("Turbulence", 3D) = "white" {} }
    SubShader
    {
        Tags { "RenderPipeline"="UniversalPipeline" "RenderType"="Opaque" "Queue"="Geometry+10" }
        Pass
        {
            Tags { "LightMode"="SRPDefaultUnlit" }
            ZWrite On
            Cull Off
            HLSLPROGRAM
            #pragma target 3.5
            #pragma vertex Vert
            #pragma fragment Frag
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
            TEXTURE3D(_Turbulence);
            SAMPLER(sampler_Turbulence);
            struct Input { float3 world : POSITION; float4 uv : TEXCOORD0; };
            struct Varying { float4 pos : SV_POSITION; float4 uv : TEXCOORD0; float3 world : TEXCOORD1; };
            Varying Vert(Input v)
            {
                Varying o;
                o.pos = TransformWorldToHClip(v.world);
                o.world = v.world;
                o.uv = v.uv;
                return o;
            }
            half4 Frag(Varying i) : SV_Target
            {
                float3 n = normalize(cross(ddy(i.world),ddx(i.world)));
                float3 view = normalize(GetCameraPositionWS() - i.world);
                n = dot(n,view) < 0 ? -n : n;
                float3 reflected = reflect(-view,n);
                float3 interior = i.world + .21*refract(-view,n,.76);
                float4 vein = SAMPLE_TEXTURE3D(_Turbulence,sampler_Turbulence,interior*.13);
                float edge = 1 - smoothstep(.0,.066,min(i.uv.x,1-i.uv.x));
                float glint = pow(saturate(dot(reflected,normalize(float3(-.43,.71,.6)))),32);
                float rim = pow(1-saturate(dot(view,n)),3);
                float sky = smoothstep(-.2,.19,reflected.y);
                float cut = i.uv.y + .18*vein.b - (1.42 - 1.65*i.uv.z);
                clip(-cut);
                float crack = 1 - smoothstep(.0,.019,abs(vein.r-.5));
                float split = frac(dot(interior,float3(.73,3.43,-.86))+.5*vein.g);
                float flash = exp2(-30*abs(i.uv.y-i.uv.w));
                float3 body = lerp(float3(.006,.043,.22),float3(.07,.67,1.07),saturate(i.uv.y+.31*vein.g));
                body *= .47+.36*sky+.26*split;
                body += float3(.12,.46,.69)*(.28*crack+.47*edge+rim);
                body += float3(.59,.94,1.18)*(.67*edge+1.3*glint+.37*flash+smoothstep(-.125,0,cut));
                return half4(body,1);
            }
            ENDHLSL
        }
    }
}
