function glRender(F) {
  const gl = R.gl;
  const T = R.fxOk && F.fx ? R.T : null;
  const X = T && FX.ok && FX.T ? FX.T : null; // тестова версія: власні цілі для відображення, піраміди блуму й променів
  gl.bindFramebuffer(gl.FRAMEBUFFER, T ? T.scene.fb : null);
  gl.viewport(0, 0, R.rw, R.rh);
  gl.disable(gl.BLEND);

  // 1. Sky
  const sky = R.progs.sky;
  gl.useProgram(sky.p);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, R.tex.atlas);
  gl.uniform1i(sky.u.uAtlas, 0);
  gl.uniform3fv(sky.u.uRight, F.b.right);
  gl.uniform3fv(sky.u.uUp, F.b.up);
  gl.uniform3fv(sky.u.uFwd, F.b.fwd);
  gl.uniform3fv(sky.u.uTint, F.tint);
  gl.uniform2fv(sky.u.uCenter, F.center);
  gl.uniform1f(sky.u.uTan, F.b.tan);
  gl.uniform1f(sky.u.uAspect, F.aspect);
  gl.uniform1f(sky.u.uTime, F.time);
  gl.uniform1f(sky.u.uWarp, F.warp);
  gl.uniform1f(sky.u.uAlpha, F.atlasAlpha);
  gl.uniform1f(sky.u.uMotion, F.motion);
  drawFull(sky);

  // 2. Stars
  gl.enable(gl.BLEND);
  const st = R.progs.star, u = st.u;
  const starLayout = [['aPos', 3, 0], ['aCol', 3, 3], ['aSize', 1, 6], ['aSector', 1, 7], ['aKind', 1, 8], ['aSeed', 1, 9]];
  gl.useProgram(st.p);
  bindAttribs(st, R.buf.stars, starLayout, STRIDE);
  setCam(st, F);
  gl.uniform3fv(u.uPEye, F.pb.eye);
  gl.uniform3fv(u.uPRight, F.pb.right);
  gl.uniform3fv(u.uPUp, F.pb.up);
  gl.uniform3fv(u.uPFwd, F.pb.fwd);
  gl.uniform1f(u.uPTan, F.pb.tan);
  gl.uniform2fv(u.uPCenter, F.pcenter);
  gl.uniform2f(u.uViewport, R.rw, R.rh);
  gl.uniform2fv(u.uPointer, F.pointer);
  gl.uniform1f(u.uPointerOn, F.pointerOn);
  gl.uniform1f(u.uDpr, R.rdpr);
  gl.uniform1f(u.uTime, F.time);
  gl.uniform1f(u.uMotion, F.motion);
  gl.uniform1f(u.uForm, F.form);
  gl.uniform1f(u.uSizeK, F.sizeK);
  gl.uniform3fv(u.uCenters, F.centers);
  gl.uniform3fv(u.uMX, F.mx);
  gl.uniform3fv(u.uMY, F.my);
  gl.uniform3fv(u.uMZ, F.mz);
  gl.uniform1f(u.uMask, F.mask);
  gl.uniform1f(u.uSelected, F.selected);
  gl.uniform1f(u.uSelTopic, F.selTopic);
  gl.uniform1f(u.uHoverArea, F.hoverArea);
  gl.uniform3fv(u.uHover, F.hover);
  gl.uniform1f(u.uHoverStr, F.hoverStr);
  gl.uniform1f(u.uFocus, F.focus);
  gl.uniform1f(u.uAperture, F.aperture * R.q.dof);
  gl.uniform1f(u.uShutter, F.shutter);
  gl.uniform1f(u.uMaxSize, R.maxPoint);
  gl.uniform1f(u.uGain, 1);
  gl.uniform1f(u.uDim, F.dim);
  gl.uniform1f(u.uSelK, F.selK);
  gl.uniform1f(u.uTopicK, F.topicK);
  gl.uniform1f(u.uDust, 0);
  gl.uniform1f(u.uMirror, 0);
  gl.uniform1f(u.uPlaneY, FX.planeY);
  gl.uniform1f(u.uFogK, FX.ok ? FX.P.depth : 0);
  gl.uniform1f(u.uFogNear, FX.F.fogNear);
  gl.uniform1f(u.uFogFar, FX.F.fogFar);
  gl.uniform3fv(u.uFogCol, FX.F.fogCol);
  gl.uniform1f(u.uEmis, X ? FX.P.bloom * 0.9 : 0);

  // 2b. Planar reflection (test): mirrored pass, then the dark mirror over the sky
  if (X && FX.P.refl > 0.004 && FX.F.planeK > 0.004) {
    fxReflect(F, X, st);
    gl.bindFramebuffer(gl.FRAMEBUFFER, T.scene.fb);
    gl.viewport(0, 0, R.rw, R.rh);
    gl.enable(gl.BLEND);
    fxDrawPlane(F, X);
    gl.useProgram(st.p);
    bindAttribs(st, R.buf.stars, starLayout, STRIDE);
  }

  gl.blendFunc(gl.ONE, gl.ONE);
  gl.drawArrays(gl.POINTS, R.ranges.A[0], R.ranges.A[1]);
  // dust lanes
  gl.uniform1f(u.uDust, 1);
  gl.uniform1f(u.uGain, F.dust);
  gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA);
  gl.drawArrays(gl.POINTS, R.ranges.B[0], R.ranges.B[1]);
  gl.uniform1f(u.uDust, 0);
  gl.uniform1f(u.uGain, 1);

  // 3. Glows (back), black-hole shadow, objects, front glows
  const sp = R.progs.sprite;
  gl.useProgram(sp.p);
  setCam(sp, F);
  gl.uniform1f(sp.u.uMirror, 0);
  gl.blendFunc(gl.ONE, gl.ONE);
  drawSprites(F.sprites.back, sp, F);
  gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA);
  drawSprites(F.sprites.dark, sp, F);

  gl.useProgram(st.p);
  bindAttribs(st, R.buf.stars, starLayout, STRIDE);
  gl.blendFunc(gl.ONE, gl.ONE);
  gl.drawArrays(gl.POINTS, R.ranges.C[0], R.ranges.C[1]);

  // 3b. Procedural instances (test): crystal shards around the core
  if (X) fxDrawShards(F, false, R.rh / 2);

  gl.useProgram(sp.p);
  gl.blendFunc(gl.ONE, gl.ONE);
  drawSprites(F.sprites.front, sp, F);

  // 3c. Depth (test): bokeh motes in front of the scene
  if (X) fxDrawMotes(F);
  gl.disable(gl.BLEND);

  if (!T) return;
  if (X) { fxPost(F, T, X); return; }

  // 4. Bloom
  const pf = R.progs.prefilter, dn = R.progs.down, bl = R.progs.blur, cp = R.progs.composite;
  const pass = (prog, src, dst, setup) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fb);
    gl.viewport(0, 0, dst.w, dst.h);
    gl.useProgram(prog.p);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, src.tex);
    gl.uniform1i(prog.u.uTex, 0);
    if (setup) setup(prog.u, src);
    drawFull(prog);
  };
  pass(pf, T.scene, T.half, (uu, src) => {
    gl.uniform2f(uu.uTexel, 1 / src.w, 1 / src.h);
    gl.uniform1f(uu.uThreshold, F.post.threshold);
    gl.uniform1f(uu.uKnee, 0.35);
  });
  pass(dn, T.half, T.qa, (uu, src) => gl.uniform2f(uu.uTexel, 1 / src.w, 1 / src.h));
  pass(bl, T.qa, T.qb, (uu, src) => gl.uniform2f(uu.uDir, 1 / src.w, 0));
  pass(bl, T.qb, T.qa, (uu, src) => gl.uniform2f(uu.uDir, 0, 1 / src.h));
  if (T.ea) {
    pass(dn, T.qa, T.ea, (uu, src) => gl.uniform2f(uu.uTexel, 1 / src.w, 1 / src.h));
    pass(bl, T.ea, T.eb, (uu, src) => gl.uniform2f(uu.uDir, 1 / src.w, 0));
    pass(bl, T.eb, T.ea, (uu, src) => gl.uniform2f(uu.uDir, 0, 1 / src.h));
  }

  // 5. Composite to screen
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, R.rw, R.rh);
  gl.useProgram(cp.p);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T.scene.tex); gl.uniform1i(cp.u.uScene, 0);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, T.qa.tex); gl.uniform1i(cp.u.uBloomA, 1);
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, (T.ea || T.qa).tex); gl.uniform1i(cp.u.uBloomB, 2);
  gl.uniform1f(cp.u.uKA, F.post.bloomA);
  gl.uniform1f(cp.u.uKB, T.ea ? F.post.bloomB : 0);
  gl.uniform1f(cp.u.uExposure, T.scene.hdr ? F.post.exposure : 1.0);
  gl.uniform1f(cp.u.uHDR, T.scene.hdr ? 1 : 0);
  gl.uniform1f(cp.u.uVignette, F.post.vignette);
  gl.uniform1f(cp.u.uGrain, F.post.grain * R.q.grain);
  gl.uniform1f(cp.u.uTime, F.time);
  gl.uniform1f(cp.u.uCA, F.post.ca * R.q.ca);
  gl.uniform2fv(cp.u.uCenterUV, F.post.centerUV);
  gl.uniform2f(cp.u.uRes, R.rw, R.rh);
  drawFull(cp);
  gl.activeTexture(gl.TEXTURE0);
}
