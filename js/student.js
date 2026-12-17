(function () {
  "use strict";

  if (!document.getElementById("view-check")) return;

  var repo = window.AniwinVote && window.AniwinVote.repository;
  var helpers = window.AniwinVote && window.AniwinVote.helpers;
  if (!repo || !helpers) return;

  var el = helpers.el;
  var normalizeText = helpers.normalizeText;
  var sessionKey = "aniwin-winter-2026-student-session";

  var dom = {
    brand: document.getElementById("brand-link"),
    navResults: document.getElementById("nav-results"),
    loginForm: document.getElementById("login-form"),
    nameInput: document.getElementById("student-name"),
    codeInput: document.getElementById("vote-code"),
    loginError: document.getElementById("login-error"),
    loginButton: document.getElementById("login-button"),
    checkResults: document.getElementById("check-results"),
    hello: document.getElementById("student-hello"),
    gradeFilters: document.getElementById("grade-filters"),
    search: document.getElementById("search-input"),
    resultCount: document.getElementById("result-count"),
    grid: document.getElementById("artwork-grid"),
    leaveStudent: document.getElementById("leave-student"),
    limitMessage: document.getElementById("limit-message"),
    selectionCount: document.getElementById("selection-count"),
    selectionList: document.getElementById("selection-list"),
    selectionHint: document.getElementById("selection-hint"),
    openConfirm: document.getElementById("open-confirm"),
    doneTitle: document.getElementById("done-title"),
    doneCopy: document.getElementById("done-copy"),
    donePrivate: document.getElementById("done-private"),
    doneResults: document.getElementById("done-results"),
    doneSwitch: document.getElementById("done-switch"),
    resultsStatus: document.getElementById("results-status"),
    resultsOverall: document.getElementById("results-overall"),
    resultsGrades: document.getElementById("results-grades"),
    resultsBack: document.getElementById("results-back"),
    lightbox: document.getElementById("lightbox"),
    lightboxImg: document.getElementById("lightbox-img"),
    lightboxLoading: document.getElementById("lightbox-loading"),
    lightboxError: document.getElementById("lightbox-error"),
    lightboxKicker: document.getElementById("lightbox-kicker"),
    lightboxTitle: document.getElementById("lightbox-title"),
    lightboxMeta: document.getElementById("lightbox-meta"),
    lightboxMessage: document.getElementById("lightbox-message"),
    lightboxSelect: document.getElementById("lightbox-select"),
    lightboxClose: document.getElementById("lightbox-close"),
    confirmDialog: document.getElementById("confirm-dialog"),
    confirmWorks: document.getElementById("confirm-works"),
    confirmSubmit: document.getElementById("confirm-submit"),
    confirmCancel: document.getElementById("confirm-cancel"),
    submitError: document.getElementById("submit-error")
  };

  var entryType = "artist";
  var votingAllowed = false;
  var routeSequence = 0;
  var state = {
    student: null,
    artworks: [],
    grades: [],
    selected: [],
    grade: "",
    query: "",
    submitting: false,
    checking: false,
    justSubmitted: false,
    lightboxId: "",
    allowSelect: false,
    visible: ""
  };

  function findArtwork(id) {
    return state.artworks.find(function (artwork) {
      return artwork.id === id;
    }) || null;
  }

  function isSelected(id) {
    return state.selected.indexOf(id) !== -1;
  }

  function readSessionId() {
    try {
      var raw = sessionStorage.getItem(sessionKey);
      if (!raw) return "";
      var parsed = JSON.parse(raw);
      return parsed && typeof parsed.studentId === "string" ? parsed.studentId : "";
    } catch (error) {
      return "";
    }
  }

  function saveSession(student) {
    sessionStorage.setItem(sessionKey, JSON.stringify({ studentId: student.id, participantType: student.participantType || entryType }));
  }

  function clearSession() {
    sessionStorage.removeItem(sessionKey);
    repo.logoutStudent();
    state.student = null;
    state.selected = [];
    state.justSubmitted = false;
  }

  function showMessage(node, text) {
    node.hidden = true;
    node.textContent = "";
    window.setTimeout(function () {
      node.textContent = text;
      node.hidden = false;
    }, 20);
  }

  function hideMessage(node) {
    node.hidden = true;
    node.textContent = "";
  }


  function hideLimitMessage() {
    hideMessage(dom.limitMessage);
    hideMessage(dom.lightboxMessage);
  }

  function syncBarSpace() {
    if (!document.body.classList.contains("has-selection-bar")) return;
    var bar = document.querySelector(".selection-bar");
    if (!bar) return;
    document.documentElement.style.setProperty("--bar-space", (bar.offsetHeight + 16) + "px");
  }

  function show(name) {
    ["check", "gallery", "done", "results"].forEach(function (id) {
      document.getElementById("view-" + id).hidden = id !== name;
    });
    document.body.classList.toggle("has-selection-bar", name === "gallery");
    if (name === "results") dom.navResults.setAttribute("aria-current", "page");
    else dom.navResults.removeAttribute("aria-current");
    if (name !== "gallery") {
      if (dom.lightbox.open) dom.lightbox.close();
      if (!state.submitting && dom.confirmDialog.open) dom.confirmDialog.close();
    }
    if (state.visible !== name) {
      var initial = !state.visible;
      state.visible = name;
      var heading = document.querySelector("#view-" + name + " h1");
      if (heading && !initial) {
        heading.setAttribute("tabindex", "-1");
        heading.focus({ preventScroll: true });
      }
    }
    syncBarSpace();
  }

  function matchesQuery(artwork, query) {
    var q = normalizeText(query).toLowerCase();
    if (!q) return true;
    if (normalizeText(artwork.title).toLowerCase().indexOf(q) !== -1) return true;
    if (normalizeText(artwork.number).toLowerCase().indexOf(q) !== -1) return true;
    if (/^\d+$/.test(q) && String(parseInt(artwork.number, 10)) === String(parseInt(q, 10))) return true;
    return false;
  }

  function filteredArtworks() {
    return state.artworks.filter(function (artwork) {
      var gradeOk = state.grade === "전체" || artwork.grade === state.grade;
      return gradeOk && matchesQuery(artwork, state.query);
    });
  }

  function createCard(artwork) {
    var on = isSelected(artwork.id);
    var image = el("img", {
      attrs: {
        src: artwork.previewImage,
        alt: artwork.title,
        loading: "lazy",
        decoding: "async"
      }
    });
    var zoom = el("button", {
      className: "zoom-button",
      attrs: { type: "button", "data-action": "zoom", "aria-label": artwork.title + " 전체 그림 크게 보기" },
      children: [
        el("span", { className: "frame", children: [image] }),
        el("span", { className: "gallery-zoom-icon", attrs: { "aria-hidden": "true" } })
      ]
    });
    var select = el("button", {
      className: "btn btn-ghost select-button",
      text: on ? "선택 해제" : "선택",
      attrs: { type: "button", "data-action": "select", "aria-pressed": on ? "true" : "false" }
    });
    var card = el("article", {
      className: on ? "card is-selected" : "card",
      attrs: { "data-id": artwork.id },
      children: [
        zoom,
        el("div", {
          className: "card-body",
          children: [
            el("p", { className: "work-number", text: "작품 " + artwork.number }),
            el("h2", { text: artwork.title }),
            el("p", {
              className: "meta",
              children: [
                el("span", { className: "sr-only", text: "반" }),
                document.createTextNode(" " + artwork.grade + " · "),
                el("span", { className: "sr-only", text: "작가" }),
                document.createTextNode(" " + artwork.artistName)
              ]
            }),
            select
          ]
        })
      ]
    });
    return card;
  }

  function paintGrid() {
    var filtered = filteredArtworks();
    var fragment = document.createDocumentFragment();
    if (!filtered.length) {
      fragment.appendChild(el("p", { className: "empty", text: state.artworks.some(function (work) { return work.grade === state.grade; })
        ? "조건에 맞는 작품이 없습니다."
        : "아직 이 반에 등록된 작품이 없어요." }));
    } else {
      filtered.forEach(function (artwork) {
        fragment.appendChild(createCard(artwork));
      });
    }
    dom.grid.replaceChildren(fragment);
    dom.resultCount.textContent = "작품 " + filtered.length + "개";
    dom.gradeFilters.querySelectorAll(".chip").forEach(function (chip) {
      chip.setAttribute("aria-pressed", chip.dataset.grade === state.grade ? "true" : "false");
    });
  }

  function paintSelection() {
    dom.grid.querySelectorAll(".card").forEach(function (card) {
      var on = isSelected(card.dataset.id);
      card.classList.toggle("is-selected", on);
      var button = card.querySelector('[data-action="select"]');
      button.setAttribute("aria-pressed", on ? "true" : "false");
      button.textContent = on ? "선택 해제" : "선택";
      button.disabled = !votingAllowed;
    });
    dom.selectionCount.textContent = "선택한 작품 " + state.selected.length + "/3";
    dom.selectionList.replaceChildren();
    state.grades.forEach(function (grade) {
      var artwork = selectedArtworks().find(function (a) { return a.grade === grade; });
      var label = grade + " · " + (artwork ? "작품 " + artwork.number + " " + artwork.title : "미선택");
      dom.selectionList.appendChild(el("li", {
        className: artwork ? "grade-picked" : "grade-pending", text: label
      }));
    });
    dom.selectionHint.textContent = readyToSubmit()
      ? "제출 버튼을 눌러 최종 확인해 주세요."
      : "각 반에서 1개씩 선택해 주세요. 같은 반의 다른 작품을 선택하면 교체됩니다.";
    dom.openConfirm.disabled = !votingAllowed || !readyToSubmit() || state.submitting;
    updateLightboxSelect();
    syncBarSpace();
  }

  function toggleSelect(id) {
    if (state.submitting || !votingAllowed) return;
    var artwork = findArtwork(id);
    if (!artwork || state.grades.indexOf(artwork.grade) === -1) return;
    if (isSelected(id)) {
      state.selected = state.selected.filter(function (item) { return item !== id; });
    } else {
      state.selected = state.selected.filter(function (item) {
        var previous = findArtwork(item);
        return previous && previous.grade !== artwork.grade;
      }).concat(id);
    }
    hideLimitMessage();
    paintSelection();
  }

  function updateLightboxSelect() {
    if (!state.lightboxId) return;
    var on = isSelected(state.lightboxId);
    dom.lightboxSelect.hidden = !state.allowSelect;
    dom.lightboxSelect.disabled = !votingAllowed;
    dom.lightboxSelect.textContent = on ? "선택 해제" : "이 작품 선택";
    dom.lightboxSelect.setAttribute("aria-pressed", on ? "true" : "false");
  }

  function openLightbox(artwork, allowSelect) {
    state.lightboxId = artwork.id;
    state.allowSelect = Boolean(allowSelect);
    hideMessage(dom.lightboxMessage);
    dom.lightboxKicker.textContent = "작품 " + artwork.number;
    dom.lightboxTitle.textContent = artwork.title;
    dom.lightboxMeta.textContent = artwork.grade + " · " + artwork.artistName;
    dom.lightboxLoading.hidden = false;
    dom.lightboxError.hidden = true;
    dom.lightboxImg.hidden = true;
    dom.lightboxImg.alt = artwork.title;
    dom.lightboxImg.removeAttribute("src");
    updateLightboxSelect();
    if (!artwork.fullImage) {
      dom.lightboxLoading.hidden = true;
      dom.lightboxError.hidden = false;
      dom.lightboxError.textContent = "이미지를 불러오지 못했습니다.";
    } else {
      dom.lightboxImg.onload = function () {
        dom.lightboxLoading.hidden = true;
        dom.lightboxError.hidden = true;
        dom.lightboxImg.hidden = false;
      };
      dom.lightboxImg.onerror = function () {
        dom.lightboxLoading.hidden = true;
        dom.lightboxImg.hidden = true;
        dom.lightboxError.hidden = false;
        dom.lightboxError.textContent = "이미지를 불러오지 못했습니다.";
      };
      dom.lightboxImg.src = artwork.fullImage;
    }
    if (!dom.lightbox.open) dom.lightbox.showModal();
  }

  function renderGradeFilters() {
    var grades = ["전체"].concat(state.grades);
    dom.gradeFilters.replaceChildren();
    grades.forEach(function (grade) {
      var button = el("button", {
        className: "chip",
        text: grade,
        attrs: {
          type: "button",
          "aria-pressed": grade === state.grade ? "true" : "false"
        }
      });
      button.dataset.grade = grade;
      dom.gradeFilters.appendChild(button);
    });
  }

  function renderGallery() {
    dom.hello.textContent = state.student.name + " 님의 투표 화면입니다.";
    paintGrid();
    paintSelection();
  }

  async function renderDone() {
    dom.doneTitle.textContent = state.justSubmitted ? "투표를 완료했습니다" : "이미 투표를 완료했습니다";
    dom.doneCopy.textContent = state.justSubmitted
      ? "투표가 저장되었습니다. 제출한 내용은 바꿀 수 없습니다."
      : "이미 제출한 투표는 이미 저장되어 있습니다.";
    var published = false;
    try {
      published = await repo.isResultsPublished();
    } catch (error) {
      published = false;
    }
    dom.donePrivate.hidden = published;
    dom.doneResults.hidden = !published;
  }

  function resultCard(item) {
    var image = el("img", {
      attrs: { src: item.image, alt: item.title, loading: "lazy", decoding: "async" }
    });
    var button = el("button", {
      className: "result-card result-zoom",
      attrs: { type: "button" },
      children: [
        el("span", { className: "result-frame", children: [image] }),
        el("span", {
          children: [
            el("span", { className: "rank-badge" + ((item.rank == null || Number(item.rank) > 5) ? " rank-none" : Number(item.rank) >= 1 && Number(item.rank) <= 3 ? " rank-medal-" + Number(item.rank) : ""), text: item.rank + "위" }),
            el("h3", { text: item.title }),
            el("p", { className: "meta", text: "작품 " + item.number + " · " + item.grade + " · " + item.artistName })
          ]
        })
      ]
    });
    button.addEventListener("click", function () {
      openLightbox({
        id: item.id,
        number: item.number,
        title: item.title,
        grade: item.grade,
        artistName: item.artistName,
        fullImage: item.fullImage
      }, false);
    });
    return button;
  }

  function renderResultBlock(title, note, items) {
    var list = el("div", { className: "result-list" });
    if (!items.length) {
      list.appendChild(el("p", { className: "empty", text: "표시할 수상 작품이 없습니다." }));
    } else {
      items.forEach(function (item) {
        list.appendChild(resultCard(item));
      });
    }
    return el("section", {
      className: "section-block",
      children: [
        el("h2", { text: title }),
        el("p", { className: "hint", text: note }),
        list
      ]
    });
  }

  async function renderResults() {
    dom.resultsOverall.replaceChildren();
    dom.resultsGrades.replaceChildren();
    var data;
    try {
      data = await repo.getStudentResults();
    } catch (error) {
      dom.resultsStatus.textContent = "결과를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.";
      return;
    }
    if (!data.published) {
      dom.resultsStatus.textContent = "결과는 아직 공개되지 않았습니다.";
      return;
    }
    dom.resultsStatus.textContent = "공개된 상위 작품입니다. 같은 표는 같은 순위로 함께 보여 줍니다.";
    dom.resultsOverall.appendChild(renderResultBlock(
      "전체 상위 작품",
      "전시 전체에서 상위 작품만 보여 줍니다.",
      data.overall
    ));
    data.grades.forEach(function (group) {
      dom.resultsGrades.appendChild(renderResultBlock(
        group.grade + " 상위 작품",
        "이 반의 상위 작품을 보여 줍니다.",
        group.items
      ));
    });
  }

  async function renderRoute() {
    var seq = ++routeSequence;
    try {
      hideMessage(document.getElementById("route-error"));
      if (location.hash === "#results") {
        show("results");
        await renderResults();
        return;
      }
      var operation = await repo.getVotingState();
      if (seq !== routeSequence) return;
      if (!operation || !operation.ok) throw new Error("운영 상태 확인 실패");
      var entryNotice = document.getElementById("entry-status");
      entryNotice.hidden = operation.votingOpen === true;
      entryNotice.textContent = "현재 투표가 중지되었습니다. 이미 제출한 기록은 유지됩니다.";
      votingAllowed = operation.votingOpen === true && (!state.student || state.student.participantType !== "guest" || operation.guestOpen === true);
      var galleryNotice = document.getElementById("gallery-status");
      galleryNotice.hidden = votingAllowed;
      galleryNotice.textContent = operation.votingOpen ? "현재 외부 방문객 투표가 중지되었습니다." : "현재 투표가 중지되었습니다. 작품은 감상할 수 있습니다.";
      if (!state.student) {
        show("check");
        return;
      }
      var voted = await repo.hasVoted(state.student.id);
      if (seq !== routeSequence) return;
      if (voted) {
        show("done");
        await renderDone();
        return;
      }
      var enteringGallery = state.visible !== "gallery";
      show("gallery");
      if (enteringGallery) renderGallery();
      else paintSelection();
    } catch (error) {
      if (seq !== routeSequence) return;
      votingAllowed = false;
      if (state.visible === "gallery") { paintSelection(); var notice = document.getElementById("gallery-status"); notice.hidden=false; notice.textContent="운영 상태를 확인하지 못했습니다. 새로고침해 주세요."; }
      else { show("check"); showMessage(document.getElementById("route-error"), "기록을 확인하지 못했습니다. 새로고침해 주세요."); }
    }
  }

  function go(hash) {
    if (location.hash === hash) renderRoute();
    else location.hash = hash;
  }

  function resetEntry(){
    document.getElementById("entry-choice").hidden=false;
    document.getElementById("entry-fields").hidden=true;
    hideMessage(dom.loginError);
  }
  function switchStudent() {
    resetEntry();
    clearSession();
    go("#home");
  }

  function selectedArtworks() {
    return state.selected.map(findArtwork).filter(Boolean).sort(function (a, b) {
      return state.grades.indexOf(a.grade) - state.grades.indexOf(b.grade);
    });
  }

  function readyToSubmit() {
    var works = selectedArtworks();
    return works.length === 3 && state.grades.length === 3 && state.grades.every(function (grade) {
      return works.filter(function (a) { return a.grade === grade; }).length === 1;
    });
  }

  function fillConfirm() {
    dom.confirmWorks.replaceChildren();
    hideMessage(dom.submitError);
    selectedArtworks().forEach(function (artwork) {
      var image = el("img", {
        attrs: { src: artwork.previewImage, alt: artwork.title }
      });
      dom.confirmWorks.appendChild(el("article", {
        className: "confirm-work",
        children: [
          el("div", { className: "confirm-frame", children: [image] }),
          el("div", {
            children: [
              el("p", { className: "work-number", text: "작품 " + artwork.number }),
              el("h3", { text: artwork.title }),
              el("p", { className: "meta", text: artwork.grade + " · " + artwork.artistName })
            ]
          })
        ]
      }));
    });
  }

  function lockConfirm(locked) {
    dom.confirmSubmit.disabled = locked;
    dom.confirmCancel.disabled = locked;
    dom.openConfirm.disabled = locked || !votingAllowed || !readyToSubmit();
    dom.confirmSubmit.textContent = locked ? "제출하는 중…" : "이 내용으로 제출";
  }

  async function submitVote() {
    if (state.submitting) return;
    if (!votingAllowed || !readyToSubmit()) return;
    state.submitting = true;
    lockConfirm(true);
    hideMessage(dom.submitError);
    try {
      var result = await repo.submitBallot({
        studentId: state.student.id,
        artworkIds: selectedArtworks().map(function (a) { return a.id; })
      });
      if (!result.ok) {
        state.submitting = false;
        lockConfirm(false);
        if (result.reason === "session_expired") {
          dom.confirmDialog.close();
          clearSession();
          await renderRoute();
          showMessage(dom.loginError, result.message);
          return;
        }
        if (result.reason === "already_voted") {
          state.justSubmitted = false;
          dom.confirmDialog.close();
          await renderRoute();
          return;
        }
        showMessage(dom.submitError, result.message);
        return;
      }
      state.justSubmitted = true;
      state.selected = [];
      state.submitting = false;
      lockConfirm(false);
      dom.confirmDialog.close();
      await renderRoute();
    } catch (error) {
      state.submitting = false;
      lockConfirm(false);
      showMessage(dom.submitError, "저장하지 못했습니다. 선택한 작품은 그대로 두었습니다. 다시 시도해 주세요.");
    }
  }

  function bind() {
    function choose(type) {
      entryType=type;
      var guest=type==="guest", enrolled=type==="student", phone=guest||enrolled;
      document.getElementById("entry-grade-field").hidden=!enrolled;
      document.getElementById("entry-grade").value="";
      document.getElementById("entry-choice").hidden=true;
      document.getElementById("entry-fields").hidden=false;
      document.getElementById("entry-title").textContent=guest?"외부 방문객 투표":enrolled?"작품 미참여 재원생 확인":"작품 참여 학생 확인";
      document.getElementById("entry-description").textContent=phone?"이름과 휴대폰 번호 뒤 4자리를 입력해 주세요.":"이름과 개인별 투표번호를 입력해 주세요.";
      document.getElementById("entry-code-label").textContent=phone?"휴대폰 번호 뒤 4자리":"투표번호";
      document.getElementById("entry-hint").textContent=phone?"이름과 번호 뒤 4자리는 참여 확인 및 중복 투표 관리에 사용되며 관리자만 조회할 수 있습니다.":"투표번호는 안내받은 그대로 입력해 주세요.";
      dom.codeInput.maxLength=phone?4:30;
      dom.codeInput.value=""; dom.nameInput.value=""; hideMessage(dom.loginError);
    }
    document.querySelectorAll("[data-entry]").forEach(function(b){b.onclick=function(){choose(b.dataset.entry);};});
    document.getElementById("entry-back").onclick=resetEntry;

    dom.brand.addEventListener("click", function (event) {
      event.preventDefault();
      go("#home");
    });
    dom.navResults.addEventListener("click", function (event) {
      event.preventDefault();
      go("#results");
    });
    dom.checkResults.addEventListener("click", function () { go("#results"); });
    dom.doneResults.addEventListener("click", function () { go("#results"); });
    dom.resultsBack.addEventListener("click", function () { go("#home"); });
    dom.leaveStudent.addEventListener("click", switchStudent);
    dom.doneSwitch.addEventListener("click", switchStudent);

    dom.loginForm.addEventListener("submit", async function (event) {
      event.preventDefault();
      if (state.checking) return;
      state.checking = true;
      dom.loginButton.disabled = true;
      hideMessage(dom.loginError);
      try {
        var grade = document.getElementById("entry-grade").value;
        if (entryType !== "artist" && !/^[0-9]{4}$/.test(dom.codeInput.value.trim())) { showMessage(dom.loginError,"휴대폰 번호 뒤 4자리를 입력해 주세요."); return; }
        if (entryType === "student" && !grade) { showMessage(dom.loginError,"소속 반을 선택해 주세요."); return; }
        var result = await (entryType === "guest" ? repo.verifyGuest : entryType === "student" ? repo.verifyEnrolled : repo.verifyStudent)(dom.nameInput.value, dom.codeInput.value, grade);
        if (!result.ok) {
          showMessage(dom.loginError, result.message);
          if (!normalizeText(dom.nameInput.value)) dom.nameInput.focus();
          else dom.codeInput.focus();
          return;
        }
        state.student = Object.assign({},result.student,{participantType:result.student.participantType || entryType});
        state.selected = [];
        state.justSubmitted = false;
        saveSession(state.student);
        dom.nameInput.value = "";
        dom.codeInput.value = "";
        go("#home");
      } catch (error) {
        showMessage(dom.loginError, "기록을 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.");
      } finally {
        state.checking = false;
        dom.loginButton.disabled = false;
      }
    });

    dom.gradeFilters.addEventListener("click", function (event) {
      var button = event.target.closest(".chip");
      if (!button) return;
      state.grade = button.dataset.grade;
      paintGrid();
      paintSelection();
    });

    dom.search.addEventListener("input", function () {
      state.query = dom.search.value;
      paintGrid();
      paintSelection();
    });

    dom.grid.addEventListener("click", function (event) {
      var button = event.target.closest("button");
      if (!button || !dom.grid.contains(button)) return;
      var card = button.closest(".card");
      if (!card) return;
      var artwork = findArtwork(card.dataset.id);
      if (!artwork) return;
      if (button.dataset.action === "zoom") openLightbox(artwork, true);
      if (button.dataset.action === "select") {
        toggleSelect(artwork.id);
        
      }
    });

    dom.lightboxSelect.addEventListener("click", function () {
      if (!state.allowSelect || !state.lightboxId) return;
      toggleSelect(state.lightboxId);
    });
    dom.lightboxClose.addEventListener("click", function () {
      dom.lightbox.close();
    });
    dom.lightbox.addEventListener("click", function (event) {
      var rect = dom.lightbox.getBoundingClientRect();
      var inside = event.clientX >= rect.left && event.clientX <= rect.right &&
        event.clientY >= rect.top && event.clientY <= rect.bottom;
      if (!inside) dom.lightbox.close();
    });
    dom.lightbox.addEventListener("close", function () {
      state.lightboxId = "";
      dom.lightboxImg.removeAttribute("src");
    });

    dom.openConfirm.addEventListener("click", function () {
      if (state.submitting || !readyToSubmit()) return;
      fillConfirm();
      dom.confirmDialog.showModal();
      dom.confirmCancel.focus();
    });
    dom.confirmCancel.addEventListener("click", function () {
      if (state.submitting) return;
      dom.confirmDialog.close();
    });
    dom.confirmSubmit.addEventListener("click", submitVote);
    dom.confirmDialog.addEventListener("cancel", function (event) {
      if (state.submitting) event.preventDefault();
    });

    window.addEventListener("hashchange", function () {
      renderRoute();
    });
    window.addEventListener("storage", function (event) {
      if (event.key === repo.storageKey) renderRoute();
    });
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "visible") renderRoute();
    });
    window.addEventListener("resize", syncBarSpace);
  }

  async function init() {
    state.artworks = await repo.listArtworks();
    state.grades = await repo.listGrades();
    state.grade = "전체";
    renderGradeFilters();
    var sessionId = readSessionId();
    if (sessionId) {
      var profile;
      try { profile = await repo.getStudentProfile(sessionId); } catch(e) { profile = null; }
      if (profile) { var saved = JSON.parse(sessionStorage.getItem(sessionKey)); state.student = Object.assign({},profile,{participantType:profile.participantType || saved.participantType || (profile.grade === "외부 방문객" ? "guest" : "artist")}); }
      else sessionStorage.removeItem(sessionKey);
    }
    bind();
    window.setInterval(function(){ if (!state.submitting && !state.checking && document.visibilityState === "visible" && location.hash !== "#results") renderRoute(); }, 15000);
    await renderRoute();
    document.getElementById("view-loading").hidden = true;
  }

  init().catch(function () {
    document.getElementById("view-loading").hidden = true;
    var main = document.getElementById("main");
    var message = document.createElement("p");
    message.className = "alert";
    message.textContent = "작품을 불러오지 못했습니다. 인터넷 연결과 행사 등록 상태를 확인해 주세요.";
    main.prepend(message);
  });
})();
