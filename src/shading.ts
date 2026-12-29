import * as T from 'three'

// Orthographic screen-space contact shading. A pair of opposite samples cancels
// the slope of a flat surface. Depth differences are measured in scene metres.
export function shading(renderer: T.WebGLRenderer) {
  const size = new T.Vector2()
  const hdr = renderer.extensions.has('EXT_color_buffer_float')
  const gl = renderer.getContext() as WebGL2RenderingContext
  const supported = gl.getInternalformatParameter(
    gl.RENDERBUFFER,
    hdr ? gl.RGBA16F : gl.RGBA8,
    gl.SAMPLES,
  ) as Int32Array
  const target = new T.WebGLRenderTarget(1, 1, {
    type: hdr ? T.HalfFloatType : T.UnsignedByteType,
    samples: Math.min(supported[0] || 0, 4),
    depthTexture: new T.DepthTexture(1, 1),
  })
  const pass = new T.Scene(),
    camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const geometry = new T.PlaneGeometry(2, 2)
  const material = new T.ShaderMaterial({
    uniforms: {
      colorTex: { value: target.texture },
      depthTex: { value: target.depthTexture },
      px: { value: size },
      unit: { value: 1 },
    },
    vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `
   uniform sampler2D colorTex,depthTex;
   uniform vec2 px;
   uniform float unit;
   varying vec2 v;
   float depth(vec2 at){return textureLod(depthTex,at,0.0).r*159.9;}
   float arc(float dz,float r){return dz*inversesqrt(dz*dz+r*r);}
   void main(){
    vec4 c=texture2D(colorTex,v);
    if(c.a<.001){gl_FragColor=vec4(0.);return;}
    float z=depth(v),occ=0.;
    if(z<110.){
     float theta=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005838))))*3.14159;
     vec2 angle=vec2(cos(theta),sin(theta));
     for(int i=0;i<18;i++){
      float t=(float(i)+1.)/18.;
      vec2 stepPx=round(angle*(1.25+unit*t*t*.52));
      float r=length(stepPx)/unit;
      float a=z-depth(v+stepPx/px);
      float b=z-depth(v-stepPx/px);
      float range=max(abs(a),abs(b));
      occ+=max(0.,arc(a,r)+arc(b,r)-.045)*(1.-smoothstep(.26,1.12,range));
      angle=mat2(.36236,.93204,-.93204,.36236)*angle;
     }
    }
    vec3 col=c.rgb/c.a;
    col*=exp(-min(occ,10.)*vec3(.055,.062,.071));
    vec3 base=vec3(.71);
    col=min(col,base)+.32*(1.-exp(-max(col-base,0.)/.34));
    gl_FragColor=vec4(col,c.a);
    #include <colorspace_fragment>
    gl_FragColor.rgb*=c.a;
   }`,
  })
  pass.add(new T.Mesh(geometry, material))
  return {
    render(world: T.Scene, cam: T.OrthographicCamera) {
      renderer.getDrawingBufferSize(size)
      target.setSize(size.x, size.y)
      material.uniforms.unit.value = size.x / (cam.right - cam.left)
      renderer.setRenderTarget(target)
      renderer.render(world, cam)
      renderer.setRenderTarget(null)
      renderer.render(pass, camera)
    },
    dispose() {
      target.dispose()
      geometry.dispose()
      material.dispose()
    },
  }
}
