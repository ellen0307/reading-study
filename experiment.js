/* 노래 가사와 글 학습 실험 — 피험자 간 설계 (가창 vs 반주)
 * jsPsych 8 + DataPipe(저장소: 연구자 Google Drive)
 * URL 옵션(테스트용): ?test=1 (저장 안 함), ?cond=vocal 또는 ?cond=inst (조건 강제 지정)
 */
(function () {
  "use strict";
  const C = window.CONFIG;
  const S = window.STIMULI;
  const params = new URLSearchParams(window.location.search);
  const TEST = params.get("test") === "1" || !C.DATAPIPE_EXPERIMENT_ID;

  const state = {
    condition: null,
    music: null,
    calib: null,
    beeps: {},
    soundcheck: { attempts: 0, passed: false, n: null, lastCorrect: false },
    inReading: false,
    r: null, // 현재 읽기 화면의 측정값
    perPassage: {}, // 요약용
    post: {},
    t0: performance.now()
  };

  const jsPsych = initJsPsych({
    on_interaction_data_update: function (d) {
      if (!state.inReading || !state.r) return;
      if (d.event === "blur") {
        state.r.blurCount += 1;
        state.r.blurStart = performance.now();
      } else if (d.event === "focus" && state.r.blurStart !== null) {
        state.r.blurMs += performance.now() - state.r.blurStart;
        state.r.blurStart = null;
      }
    }
  });
  window.__jsPsych = jsPsych; // 테스트 확인용
  if (TEST || params.get("debug") === "1") window.__state = state;

  const pid = jsPsych.randomization.randomID(10);
  const startedAt = new Date();
  const dateStr = startedAt.getFullYear() + "-" + String(startedAt.getMonth() + 1).padStart(2, "0") + "-" + String(startedAt.getDate()).padStart(2, "0");
  jsPsych.data.addProperties({ participant_id: pid, exp_version: C.VERSION, test_mode: TEST, started_at: startedAt.toISOString() });

  // ---------- 공통 도우미 ----------
  const btnGroup = () => document.querySelectorAll("#jspsych-html-button-response-btngroup button");
  const box = (html) => '<div class="box">' + html + "</div>";

  function endWith(html) {
    if (state.music) state.music.pause();
    if (state.calib) state.calib.pause();
    jsPsych.abortExperiment(box(html));
  }

  function loadAudio(src, loop) {
    return new Promise(function (resolve, reject) {
      const a = new Audio();
      a.preload = "auto";
      a.loop = !!loop;
      let done = false;
      const timer = setTimeout(function () { if (!done) { done = true; reject(new Error("timeout: " + src)); } }, 30000);
      a.addEventListener("canplaythrough", function () { if (!done) { done = true; clearTimeout(timer); resolve(a); } }, { once: true });
      a.addEventListener("error", function () { if (!done) { done = true; clearTimeout(timer); reject(new Error("load error: " + src)); } }, { once: true });
      a.src = src;
      a.load();
    });
  }

  const timeline = [];

  // ---------- 1. 접속 환경 확인 (PC 전용) ----------
  timeline.push({
    type: jsPsychBrowserCheck,
    minimum_width: 800,
    minimum_height: 500,
    window_resize_message:
      '<p>브라우저 창이 너무 작습니다. 창을 키워 주세요.</p><p>최소 너비: <span id="browser-check-min-width"></span>px, 현재 너비: <span id="browser-check-actual-width"></span>px</p>',
    resize_fail_button_text: "창을 키울 수 없습니다",
    inclusion_function: function (d) { return !d.mobile; },
    exclusion_message: function (d) {
      return d.mobile
        ? box("<p>이 실험은 <b>PC(노트북·데스크톱)</b>에서만 참여할 수 있습니다.</p><p>PC로 다시 접속해 주세요. 창을 닫으셔도 됩니다.</p>")
        : box("<p>창 크기가 너무 작아 실험을 진행할 수 없습니다. 더 큰 화면에서 다시 접속해 주세요.</p>");
    },
    data: { trial_tag: "browser_check" }
  });

  // ---------- 2. 설명문과 동의 ----------
  const consentHTML =
    "<h2>" + C.EXPERIMENT_TITLE + " 참여 안내</h2>" +
    '<div class="consent">' +
    "<p>이 실험은 " + C.COURSE_LABEL + "를 위한 실험입니다. 생명윤리위원회(IRB)의 심의를 받지 않았습니다.</p>" +
    "<h3>무엇을 하나요?</h3>" +
    "<p>배경음악이 나오는 상황에서 글을 읽고 이해하는 과정을 알아보는 실험입니다. 구체적인 목적은 실험이 끝난 뒤 안내해 드립니다.</p>" +
    "<ol><li>소리가 잘 들리는지 확인합니다.</li><li>음악이 나오는 동안 짧은 글 2편을 읽고, 글마다 객관식 문제 5개를 풉니다.</li><li>간단한 질문 몇 개에 답합니다.</li></ol>" +
    "<p><b>소요 시간:</b> 약 " + C.ESTIMATED_MINUTES + "분 &nbsp;|&nbsp; <b>준비물:</b> PC, 이어폰 또는 헤드폰(권장)</p>" +
    "<h3>참여와 중단</h3>" +
    "<p>참여는 자발적이며, 언제든지 창을 닫아 중단할 수 있습니다. 중단해도 어떠한 불이익도 없고, 중단한 경우 응답은 저장되지 않습니다.</p>" +
    "<p>음악은 편안한 크기로 직접 조절합니다. 일상생활 수준을 넘는 위험은 없습니다.</p>" +
    "<h3>자료 관리</h3>" +
    "<p>이름, 학번, 연락처 등 개인을 알아볼 수 있는 정보는 수집하지 않습니다. 응답은 무작위 번호로만 구분되어 연구자의 비공개 Google Drive 폴더에 보관되며, 수업 과제 목적으로만 사용되고 온라인에 공개되지 않습니다. 자료는 성적 확정 후 삭제합니다.</p>" +
    "<h3>참여 조건</h3>" +
    "<p>만 19세 이상이고, 이 실험의 연구 가설을 미리 알지 못하는 분만 참여할 수 있습니다.</p>" +
    "<h3>문의</h3>" +
    "<p>연구자: " + C.RESEARCHER_NAME + " (" + C.CONTACT_EMAIL + ")</p>" +
    "</div>" +
    '<p class="ask">위 내용을 읽고 참여에 동의하십니까?</p>';

  timeline.push({
    type: jsPsychHtmlButtonResponse,
    stimulus: consentHTML,
    choices: ["동의하고 참여합니다", "동의하지 않습니다"],
    data: { trial_tag: "consent" },
    on_finish: function (d) {
      d.consent = d.response === 0;
      if (!d.consent) endWith("<p>참여하지 않기로 하셨습니다. 응답은 저장되지 않았습니다.</p><p>창을 닫으셔도 됩니다.</p>");
    }
  });

  timeline.push({
    type: jsPsychHtmlButtonResponse,
    stimulus: box("<p>만 19세 이상이십니까?</p>"),
    choices: ["예", "아니오"],
    data: { trial_tag: "age_check" },
    on_finish: function (d) {
      d.age_19plus = d.response === 0;
      if (!d.age_19plus) endWith("<p>이 실험은 만 19세 이상만 참여할 수 있습니다. 응답은 저장되지 않았습니다.</p><p>창을 닫으셔도 됩니다.</p>");
    }
  });

  // ---------- 3. 조건 배정 (DataPipe 순차 배정 → 실패 시 무작위) ----------
  const mergeValue = function (d) { if (d.value && typeof d.value === "object") { Object.assign(d, d.value); } delete d.value; };

  timeline.push({
    type: jsPsychCallFunction,
    async: true,
    data: { trial_tag: "assignment" },
    on_finish: mergeValue,
    func: async function (done) {
      jsPsych.getDisplayElement().innerHTML = box("<p>잠시만 기다려 주세요…</p>");
      let cond = null;
      let source = null;
      const forced = params.get("cond");
      if (forced === "vocal" || forced === "inst") { cond = forced; source = "url"; }
      if (!cond && !TEST) {
        try {
          const c = await jsPsychPipe.getCondition(C.DATAPIPE_EXPERIMENT_ID);
          if (typeof c === "number" && isFinite(c)) { cond = c % 2 === 0 ? "vocal" : "inst"; source = "datapipe"; }
        } catch (e) { /* 아래 무작위 배정으로 대체 */ }
      }
      if (!cond) { cond = Math.random() < 0.5 ? "vocal" : "inst"; source = "random"; }
      state.condition = cond;
      jsPsych.data.addProperties({ condition: cond, condition_source: source });
      done({ condition_assigned: cond, condition_source_detail: source });
    }
  });

  // ---------- 4. 음원 불러오기 ----------
  timeline.push({
    type: jsPsychCallFunction,
    async: true,
    data: { trial_tag: "audio_load" },
    on_finish: mergeValue,
    func: async function (done) {
      jsPsych.getDisplayElement().innerHTML = box("<p>음원을 불러오는 중입니다… (최대 30초)</p>");
      try {
        state.music = await loadAudio(C.AUDIO[state.condition], true);
        state.calib = await loadAudio(C.AUDIO.calib, true);
        for (const n of [2, 3, 4, 5]) state.beeps[n] = await loadAudio(C.AUDIO.beeps[n], false);
        done({ audio_load_ok: true });
      } catch (e) {
        done({ audio_load_ok: false, audio_load_error: String(e && e.message) });
        endWith("<p>음원을 불러오지 못했습니다. 인터넷 연결을 확인하고 페이지를 새로 고쳐 다시 시도해 주세요.</p>");
      }
    }
  });

  // ---------- 5. 볼륨 조절 ----------
  timeline.push({
    type: jsPsychHtmlButtonResponse,
    stimulus: box(
      "<h3>볼륨 맞추기</h3>" +
      "<p>이어폰이나 헤드폰이 있다면 지금 착용해 주세요.</p>" +
      "<p>아래 버튼을 눌러 소리를 들으면서, 컴퓨터 볼륨을 <b>편안하게 들리는 크기</b>로 맞춰 주세요.</p>" +
      '<p><button type="button" id="calib-toggle" class="jspsych-btn">▶ 소리 재생</button></p>' +
      '<p class="hint">볼륨을 맞춘 뒤에는 실험이 끝날 때까지 볼륨을 바꾸지 말아 주세요.</p>'
    ),
    choices: ["볼륨을 맞췄습니다"],
    data: { trial_tag: "volume" },
    on_load: function () {
      const next = btnGroup();
      next.forEach(function (b) { b.disabled = true; });
      const toggle = document.getElementById("calib-toggle");
      const calib = state.calib;
      let playStart = null;
      let playedMs = 0;
      let unlocked = false;
      toggle.addEventListener("click", function () {
        if (!unlocked) {
          // 사용자 클릭 안에서 음악 재생을 한 번 허용받아 둠(Safari 대응)
          unlocked = true;
          const m = state.music;
          m.muted = true;
          m.play().then(function () { m.pause(); m.currentTime = 0; m.muted = false; }).catch(function () { m.muted = false; });
        }
        if (calib.paused) {
          calib.play();
          playStart = performance.now();
          toggle.textContent = "■ 소리 정지";
        } else {
          calib.pause();
          if (playStart) playedMs += performance.now() - playStart;
          playStart = null;
          toggle.textContent = "▶ 소리 재생";
        }
      });
      const iv = setInterval(function () {
        const total = playedMs + (playStart ? performance.now() - playStart : 0);
        if (total >= C.CALIBRATION_MIN_PLAY_MS) { next.forEach(function (b) { b.disabled = false; }); clearInterval(iv); }
      }, 200);
      state._calibIv = iv;
    },
    on_finish: function () {
      clearInterval(state._calibIv);
      state.calib.pause();
      state.calib.currentTime = 0;
    }
  });

  // ---------- 6. 소리 확인 (삐 소리 횟수 맞히기) ----------
  const soundcheckIntro = {
    type: jsPsychHtmlButtonResponse,
    stimulus: function () {
      const retry = state.soundcheck.attempts > 0
        ? '<p class="warn">정답이 아니었습니다. 이어폰·스피커 연결과 볼륨을 확인한 뒤 다시 들어 주세요. (남은 기회: ' + (C.SOUNDCHECK_MAX_ATTEMPTS - state.soundcheck.attempts) + "번)</p>"
        : "";
      return box("<h3>소리 확인</h3>" + retry + "<p>버튼을 누르면 <b>삐 소리</b>가 몇 번 납니다. 몇 번 들렸는지 세어 주세요.</p>");
    },
    choices: ["소리 듣기"],
    data: { trial_tag: "soundcheck_intro" },
    on_finish: function () { state.soundcheck.n = 2 + Math.floor(Math.random() * 4); } // 2~5번
  };
  const soundcheckPlay = {
    type: jsPsychHtmlButtonResponse,
    stimulus: box("<p>🔊 소리를 잘 들어 주세요…</p>"),
    choices: [],
    trial_duration: function () {
      const a = state.beeps[state.soundcheck.n];
      return Math.round((a && isFinite(a.duration) ? a.duration : 4) * 1000) + 700;
    },
    on_load: function () {
      const a = state.beeps[state.soundcheck.n];
      a.currentTime = 0;
      a.play().catch(function () {});
    },
    data: { trial_tag: "soundcheck_play" }
  };
  const soundcheckAnswer = {
    type: jsPsychHtmlButtonResponse,
    stimulus: box("<p>삐 소리가 몇 번 들렸나요?</p>"),
    choices: ["2번", "3번", "4번", "5번", "잘 들리지 않았음"],
    data: { trial_tag: "soundcheck_answer" },
    on_finish: function (d) {
      state.soundcheck.attempts += 1;
      d.beeps_presented = state.soundcheck.n;
      d.soundcheck_correct = d.response === state.soundcheck.n - 2;
      state.soundcheck.lastCorrect = d.soundcheck_correct;
      if (d.soundcheck_correct) state.soundcheck.passed = true;
      else if (state.soundcheck.attempts >= C.SOUNDCHECK_MAX_ATTEMPTS) {
        endWith("<p>소리 확인을 통과하지 못해 실험을 진행할 수 없습니다. 응답은 저장되지 않았습니다.</p><p>이어폰·스피커와 볼륨을 확인한 뒤 다시 접속해 주세요.</p>");
      }
    }
  };
  timeline.push({
    timeline: [soundcheckIntro, soundcheckPlay, soundcheckAnswer],
    loop_function: function () { return !state.soundcheck.lastCorrect && state.soundcheck.attempts < C.SOUNDCHECK_MAX_ATTEMPTS; }
  });

  // ---------- 7. 과제 안내 ----------
  timeline.push({
    type: jsPsychHtmlButtonResponse,
    stimulus: box(
      "<h3>안내</h3>" +
      '<ul class="left">' +
      "<li>이제 짧은 글 <b>2편</b>을 읽습니다. 글을 읽는 동안 음악이 나옵니다. <b>음악은 신경 쓰지 말고 글에 집중</b>해 주세요.</li>" +
      "<li>글을 다 읽으면 <b>'다 읽었습니다'</b> 버튼을 누르세요. 버튼을 누르면 글이 사라지고, <b>글을 보지 않은 상태에서</b> 문제 5개를 풉니다.</li>" +
      "<li>한번 넘긴 글은 다시 볼 수 없으니 <b>내용을 이해하며</b> 읽어 주세요. 글 하나당 최대 3분까지 읽을 수 있습니다.</li>" +
      "<li>실험 중에는 볼륨을 바꾸거나 다른 창·탭으로 이동하지 말아 주세요.</li>" +
      "</ul>"
    ),
    choices: ["시작하기"],
    data: { trial_tag: "task_instructions" }
  });

  // ---------- 8. 글 읽기 + 문제 (2회) ----------
  S.passages.forEach(function (p, i) {
    const passageHTML =
      '<div class="passage"><div class="passage-title">' + p.title + "</div>" +
      p.paragraphs.map(function (t) { return "<p>" + t + "</p>"; }).join("") + "</div>";

    timeline.push({
      type: jsPsychHtmlButtonResponse,
      stimulus: box("<h3>글 " + (i + 1) + " / " + S.passages.length + "</h3><p>준비가 되면 '읽기 시작'을 누르세요.<br>누르면 음악과 함께 글이 나타납니다.</p>"),
      choices: ["읽기 시작"],
      data: { trial_tag: "ready", passage_id: p.id }
    });

    timeline.push({
      type: jsPsychHtmlButtonResponse,
      stimulus: passageHTML,
      choices: ["다 읽었습니다"],
      trial_duration: C.READING_MAX_MS,
      enable_button_after: C.READING_MIN_MS,
      data: { trial_tag: "reading", passage_id: p.id, passage_chars: p.paragraphs.join("").length },
      on_load: function () {
        const m = state.music;
        const r = (state.r = { t0: performance.now(), started: false, onsetMs: null, playErr: null, played: 0, last: m.currentTime, blurCount: 0, blurMs: 0, blurStart: null, timer: null });
        state.inReading = true;
        const onPlaying = function () {
          if (!r.started) { r.started = true; r.onsetMs = Math.round(performance.now() - r.t0); }
        };
        r.onPlaying = onPlaying;
        m.addEventListener("playing", onPlaying);
        const pr = m.play();
        if (pr && pr.catch) pr.catch(function (e) { r.playErr = String((e && e.name) || e); });
        r.timer = setInterval(function () {
          const ct = m.currentTime;
          let dlt = ct - r.last;
          if (dlt < 0 && isFinite(m.duration)) dlt += m.duration; // 반복 재생으로 처음으로 돌아간 경우
          if (!m.paused && dlt > 0 && dlt < 1) r.played += dlt;
          r.last = ct;
        }, 200);
      },
      on_finish: function (d) {
        const m = state.music;
        const r = state.r;
        clearInterval(r.timer);
        m.pause();
        m.removeEventListener("playing", r.onPlaying);
        if (r.blurStart !== null) { r.blurMs += performance.now() - r.blurStart; r.blurStart = null; }
        state.inReading = false;
        d.timed_out = d.rt === null;
        d.reading_ms = d.rt === null ? C.READING_MAX_MS : Math.round(d.rt);
        d.ms_per_char = Math.round((d.reading_ms / d.passage_chars) * 10) / 10;
        d.audio_started = r.started;
        d.audio_onset_ms = r.onsetMs;
        d.audio_play_error = r.playErr;
        d.audio_played_s = Math.round(r.played * 10) / 10;
        d.blur_count = r.blurCount;
        d.blur_ms = Math.round(r.blurMs);
        state.perPassage[p.id] = Object.assign(state.perPassage[p.id] || {}, {
          reading_ms: d.reading_ms, ms_per_char: d.ms_per_char, timed_out: d.timed_out,
          audio_started: d.audio_started, audio_played_s: d.audio_played_s, blur_count: d.blur_count, blur_ms: d.blur_ms
        });
      }
    });

    timeline.push({
      type: jsPsychSurveyMultiChoice,
      preamble: '<p class="preamble">글 ' + (i + 1) + "에 대한 문제입니다. 글은 다시 볼 수 없습니다. 가장 알맞은 답을 고르세요.</p>",
      questions: p.questions.map(function (q) { return { prompt: q.prompt, options: q.options, required: true, name: q.id }; }),
      button_label: "다음",
      data: { trial_tag: "questions", passage_id: p.id },
      on_finish: function (d) {
        let correct = 0;
        p.questions.forEach(function (q) {
          const ok = d.response[q.id] === q.options[q.answer];
          d["correct_" + q.id] = ok ? 1 : 0;
          if (ok) correct += 1;
        });
        d.correct_count = correct;
        state.perPassage[p.id] = Object.assign(state.perPassage[p.id] || {}, { correct: correct, questions_rt: Math.round(d.rt) });
      }
    });
  });

  // ---------- 9. 사후 문항 ----------
  const postQuestions = [
    { name: "post_familiar", prompt: "실험 중 들은 노래를 전에 들어 본 적이 있나요?", options: ["잘 아는 곡이다", "들어 본 적은 있다", "처음 듣는다"] },
    { name: "post_lyrics", prompt: "글을 읽는 동안 노래 가사(또는 가사 내용)가 떠오르거나 신경 쓰였나요?", options: ["전혀 그렇지 않았다", "조금 그랬다", "많이 그랬다"] },
    { name: "post_volume", prompt: "실험 도중 소리를 끄거나 볼륨을 줄였나요?", options: ["아니오", "예"] },
    { name: "post_device", prompt: "소리를 무엇으로 들었나요?", options: ["이어폰 또는 헤드폰", "스피커"] },
    { name: "post_habit", prompt: "평소 공부하거나 글을 읽을 때 음악을 얼마나 자주 듣나요?", options: ["거의 듣지 않는다", "가끔 듣는다", "자주 듣는다", "거의 항상 듣는다"] },
    { name: "post_prior_A", prompt: "실험 전에 '밤에 기공을 여는 식물(CAM 광합성)'에 대해 알고 있었나요?", options: ["몰랐다", "조금 알았다", "잘 알았다"] },
    { name: "post_prior_B", prompt: "실험 전에 '알바트로스의 동적 활공'에 대해 알고 있었나요?", options: ["몰랐다", "조금 알았다", "잘 알았다"] }
  ];
  timeline.push({
    type: jsPsychSurveyMultiChoice,
    preamble: '<p class="preamble">마지막으로 몇 가지만 여쭙겠습니다.</p>',
    questions: postQuestions.map(function (q) { return { prompt: q.prompt, options: q.options, required: true, name: q.name }; }),
    button_label: "다음",
    data: { trial_tag: "post_survey" },
    on_finish: function (d) {
      postQuestions.forEach(function (q) { d[q.name] = d.response[q.name]; state.post[q.name] = d.response[q.name]; });
    }
  });

  // ---------- 10. 요약 행 (분석용, 참여자당 1행) ----------
  timeline.push({
    type: jsPsychCallFunction,
    data: { trial_tag: "summary" },
    on_finish: mergeValue,
    func: function () {
      const bc = jsPsych.data.get().filter({ trial_tag: "browser_check" }).values()[0] || {};
      const A = state.perPassage.A || {};
      const B = state.perPassage.B || {};
      return Object.assign(
        {
          reading_ms_A: A.reading_ms, reading_ms_B: B.reading_ms,
          reading_ms_mean: (A.reading_ms + B.reading_ms) / 2,
          ms_per_char_A: A.ms_per_char, ms_per_char_B: B.ms_per_char,
          timed_out_A: A.timed_out, timed_out_B: B.timed_out,
          correct_A: A.correct, correct_B: B.correct, correct_total: A.correct + B.correct,
          audio_started_A: A.audio_started, audio_started_B: B.audio_started,
          audio_played_s_A: A.audio_played_s, audio_played_s_B: B.audio_played_s,
          blur_count_A: A.blur_count, blur_count_B: B.blur_count,
          blur_ms_A: A.blur_ms, blur_ms_B: B.blur_ms,
          soundcheck_attempts: state.soundcheck.attempts,
          browser: bc.browser, browser_version: bc.browser_version, os: bc.os,
          screen_w: bc.width, screen_h: bc.height,
          total_ms: Math.round(performance.now() - state.t0)
        },
        state.post
      );
    }
  });

  // ---------- 11. 데이터 저장 ----------
  const csvString = function () { return jsPsych.data.get().ignore("stimulus").csv(); };
  if (!TEST) {
    let saveAttempts = 0;
    let saveOk = false;
    const saveTrial = {
      type: jsPsychPipe,
      action: "save",
      experiment_id: C.DATAPIPE_EXPERIMENT_ID,
      filename: function () { return pid + (saveAttempts > 0 ? "_retry" + saveAttempts : "") + ".csv"; },
      data_string: csvString,
      wait_message: box("<p>응답을 저장하고 있습니다. 창을 닫지 말아 주세요.</p>"),
      on_finish: function (d) {
        saveAttempts += 1;
        // 네트워크 오류 시 플러그인이 success=true를 돌려줄 수 있어 결과 객체를 직접 확인
        const r = d.result;
        saveOk = !!d.success && !!r && typeof r === "object" && !(r instanceof Error) && !r.error && !("stack" in r);
        d.save_ok = saveOk;
        d.save_attempt = saveAttempts;
      }
    };
    const retryScreen = {
      timeline: [{
        type: jsPsychHtmlButtonResponse,
        stimulus: box('<p class="warn">응답 저장에 실패했습니다.</p><p>인터넷 연결을 확인한 뒤 다시 시도해 주세요.</p>'),
        choices: ["다시 저장하기"]
      }],
      conditional_function: function () { return !saveOk && saveAttempts < 3; }
    };
    timeline.push({ timeline: [saveTrial, retryScreen], loop_function: function () { return !saveOk && saveAttempts < 3; } });
    timeline.push({
      timeline: [{
        type: jsPsychHtmlButtonResponse,
        stimulus: box(
          '<p class="warn">응답을 저장하지 못했습니다.</p>' +
          "<p>번거로우시겠지만 아래 버튼으로 응답 파일을 내려받아 " + C.CONTACT_EMAIL + "로 보내 주시면 감사하겠습니다. (선택 사항이며, 파일에는 이름·연락처가 들어 있지 않습니다.)</p>" +
          '<p><button type="button" class="jspsych-btn" id="dl">응답 파일 내려받기</button></p>'
        ),
        choices: ["다음"],
        on_load: function () {
          document.getElementById("dl").addEventListener("click", function () {
            jsPsych.data.get().ignore("stimulus").localSave("csv", "response_" + pid + ".csv");
          });
        }
      }],
      conditional_function: function () { return !saveOk; }
    });
  }

  // ---------- 12. 디브리핑 + 참여 기록 ----------
  timeline.push({
    type: jsPsychHtmlButtonResponse,
    stimulus: function () {
      let html =
        "<h2>참여해 주셔서 감사합니다</h2>" +
        '<div class="consent">' +
        "<h3>이 실험의 목적</h3>" +
        "<p>이 실험은 <b>노래 가사가 글 학습을 방해하는지</b> 알아보기 위한 것입니다. 참여자는 같은 노래의 두 버전, 즉 가수가 부른 원곡(가사 있음)과 반주만 있는 버전(가사 없음) 가운데 하나를 무작위로 듣게 됩니다. 두 집단의 글 읽기 시간과 문제 정답 수를 비교합니다.</p>" +
        "<p>목적을 미리 자세히 밝히지 않은 것은, 목적을 알면 글을 읽는 방식이 달라질 수 있기 때문입니다. 결과에 영향을 줄 수 있으니 아직 참여하지 않은 분들께는 실험 내용을 알리지 말아 주세요.</p>" +
        "<p>읽으신 글은 실제 과학 지식을 바탕으로 작성되었습니다.</p>" +
        "<h3>자료 관리와 문의</h3>" +
        "<p>응답은 무작위 번호로만 저장되며 수업 과제 목적으로만 사용되고, 성적 확정 후 삭제됩니다. 궁금한 점은 " + C.RESEARCHER_NAME + " (" + C.CONTACT_EMAIL + ")에게 문의해 주세요.</p>" +
        '<div class="record"><b>참여 기록</b> (보고서 부록 기재용)<br>실험 제목: ' + C.EXPERIMENT_TITLE + "<br>참여 날짜: " + dateStr + "</div>" +
        "<p>이제 창을 닫으셔도 됩니다.</p>" +
        "</div>";
      if (TEST) {
        const s = jsPsych.data.get().filter({ trial_tag: "summary" }).values()[0] || {};
        html += '<div class="testbox"><b>[테스트 모드]</b> 데이터는 저장되지 않았습니다.<br>조건: ' + state.condition +
          " | 읽기(ms) A=" + s.reading_ms_A + ", B=" + s.reading_ms_B + " | 정답 A=" + s.correct_A + ", B=" + s.correct_B +
          " | 음악 재생(초) A=" + s.audio_played_s_A + ", B=" + s.audio_played_s_B +
          '<br><button type="button" class="jspsych-btn" id="dl-test">테스트 데이터 내려받기(CSV)</button></div>';
      }
      return html;
    },
    choices: [],
    data: { trial_tag: "debrief" },
    on_load: function () {
      const b = document.getElementById("dl-test");
      if (b) b.addEventListener("click", function () { jsPsych.data.get().ignore("stimulus").localSave("csv", "test_" + pid + ".csv"); });
      window.__done = true;
    }
  });

  jsPsych.run(timeline);
})();
