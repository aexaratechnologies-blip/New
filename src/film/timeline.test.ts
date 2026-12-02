import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DIALOGUE_CUES,
  FILM_DURATION_SECONDS,
  JUMP_SCARES,
  SCENES,
  SILENCE_WINDOWS,
  clampFilmTime,
  computeSceneProgress,
  formatTimecode,
  getActiveDialogue,
  getActiveJumpScare,
  getActiveScene,
  isInDeadSilence,
  splitSubtitleTokens,
} from './timeline';

test('film duration is exactly 360 seconds (6 minutes)', () => {
  assert.equal(FILM_DURATION_SECONDS, 360);
  assert.equal(formatTimecode(0), '00:00');
  assert.equal(formatTimecode(360), '06:00');
  assert.equal(formatTimecode(155), '02:35');
});

test('all 7 scenes are contiguous from 0s to 360s without gaps or overlaps', () => {
  assert.equal(SCENES.length, 7);
  assert.equal(SCENES[0].start, 0);
  assert.equal(SCENES[SCENES.length - 1].end, FILM_DURATION_SECONDS);

  for (let i = 1; i < SCENES.length; i++) {
    assert.equal(
      SCENES[i].start,
      SCENES[i - 1].end,
      `Scene ${SCENES[i].number} must start where Scene ${SCENES[i - 1].number} ends`
    );
  }
});

test('all 16 required Hindi dialogues and narration cues exist and stay within scene boundaries', () => {
  assert.equal(DIALOGUE_CUES.length, 16);

  const requiredPhrases = [
    'अर्जुन... तुम मुझे लेने क्यों नहीं आए?',
    'कमरा नंबर 309',
    'सात साल पहले अर्जुन की बहन',
    'मुझे कमरा नंबर 309 में जाना है।',
    'इस होटल में कमरा 309 है ही नहीं।',
    'लेकिन मुझे इसी होटल से फोन आया है!',
    'तो जवाब मत देना।',
    'ये... ये सब कैसे संभव है?',
    'पीछे मत देखना...',
    'भैया... अब तुम्हें याद आया?',
    'उस रात तुमने मुझे अकेला छोड़ दिया था।',
    'तुम मुझसे क्या चाहती हो?',
    'बस... मेरे साथ चलो।',
    'यहाँ से कोई बाहर नहीं जाता।',
    'हेल्प मी... मैं कमरा 309 में फँसा हूँ...',
    'अगली बार... तुम्हारी बारी है।',
  ];

  for (const phrase of requiredPhrases) {
    assert.ok(
      DIALOGUE_CUES.some((cue) => cue.hindiText.includes(phrase)),
      `Missing required Hindi phrase: ${phrase}`
    );
  }

  for (const cue of DIALOGUE_CUES) {
    const scene = SCENES.find((s) => s.number === cue.sceneNumber);
    assert.ok(scene, `Scene ${cue.sceneNumber} missing for cue ${cue.id}`);
    assert.ok(cue.start >= scene.start, `Cue ${cue.id} starts before scene`);
    assert.ok(cue.end <= scene.end, `Cue ${cue.id} ends after scene`);
    assert.ok(cue.end > cue.start, `Cue ${cue.id} must have positive duration`);
    assert.ok(cue.redHighlights.length > 0, `Cue ${cue.id} should highlight terrifying words in red`);
  }
});

test('four distinct jump scares each have a unique variant and preceding silence window', () => {
  assert.equal(JUMP_SCARES.length, 4);
  const variants = new Set(JUMP_SCARES.map((j) => j.variant));
  assert.equal(variants.size, 4, 'Every jump scare must have a distinct visual presentation');

  assert.equal(SILENCE_WINDOWS.length, 4);
  for (const win of SILENCE_WINDOWS) {
    assert.ok(win.end > win.start);
    const scare = JUMP_SCARES.find((s) => s.id === win.precedesScareId);
    assert.ok(scare, `Silence window ${win.id} must reference a real jump scare`);
    assert.ok(win.end <= scare.start, `Silence window ${win.id} must precede its jump scare`);
  }
});

test('subtitle highlight tokenizer splits terrifying Hindi phrases cleanly', () => {
  const tokens = splitSubtitleTokens(
    'अगर अंदर से कोई आपका नाम लेकर बुलाए... तो जवाब मत देना।',
    ['जवाब मत देना']
  );
  assert.equal(tokens.length, 3);
  assert.deepEqual(tokens[1], { text: 'जवाब मत देना', highlighted: true });
  assert.equal(tokens[0].highlighted, false);
  assert.equal(tokens[2].highlighted, false);
});

test('timeline lookup helpers resolve active scene, silence, jump scare, and clamping accurately', () => {
  assert.equal(clampFilmTime(-10), 0);
  assert.equal(clampFilmTime(999), 360);
  assert.equal(getActiveScene(0).number, 1);
  assert.equal(getActiveScene(50).number, 2);
  assert.equal(getActiveScene(136).number, 3);
  assert.equal(getActiveScene(359.5).number, 7);

  assert.equal(isInDeadSilence(134.5), true);
  assert.equal(isInDeadSilence(136.5), false);
  assert.equal(getActiveJumpScare(137.0)?.variant, 'corridor_lunge');
  assert.equal(getActiveJumpScare(355.0)?.variant, 'final_phone_lunge');
  assert.equal(getActiveDialogue(209.0)?.id, 'cue_09_girl_dont_look_back');
  assert.equal(computeSceneProgress(25, SCENES[0]), 0.5);
});
