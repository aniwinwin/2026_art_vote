(function () {
  "use strict";

  if (!document.getElementById("admin-gate")) return;

  var repo = window.AniwinVote && window.AniwinVote.repository;
  var helpers = window.AniwinVote && window.AniwinVote.helpers;
  if (!repo || !helpers) return;

  var el = helpers.el;
  var flagKey = "aniwin-exhibition-admin-demo";
  var resetting = false;

  var dom = {
    gate: document.getElementById("admin-gate"),
    app: document.getElementById("admin-app"),
    form: document.getElementById("admin-form"),
    code: document.getElementById("admin-code"),
    error: document.getElementById("admin-error"),
    enter: document.getElementById("admin-enter"),
    message: document.getElementById("admin-message"),
    refresh: document.getElementById("admin-refresh"),
    exit: document.getElementById("admin-exit"),
    stats: document.getElementById("admin-stats"),
    publish: document.getElementById("publish-box"),
    overall: document.getElementById("overall-list"),
    grades: document.getElementById("grade-ranks"),
    people: document.getElementById("people-list"),
    resetOpen: document.getElementById("reset-open"),
    resetDialog: document.getElementById("reset-dialog"),
    resetCancel: document.getElementById("reset-cancel"),
    resetConfirm: document.getElementById("reset-confirm"),
    resetCode: document.getElementById("reset-code"),
    resetError: document.getElementById("reset-error")
  };

  function showMessage(node, text) {
    node.hidden = false;
    node.textContent = text;
  }

  function hideMessage(node) {
    node.hidden = true;
    node.textContent = "";
  }

  function showApp(on) {
    dom.gate.hidden = on;
    dom.app.hidden = !on;
  }

  function statCard(label, value) {
    return el("article", {
      className: "stat",
      children: [
        el("p", { className: "stat-label", text: label }),
        el("p", { className: "stat-value", text: String(value) })
      ]
    });
  }

  function rankRow(item) {
    var image = el("img", { attrs: { src: item.image, alt: "", loading: "lazy" } });
    return el("li", {
      className: "rank-row",
      children: [
        el("span", { className: "rank-badge" + ((item.rank == null || Number(item.rank) > 5) ? " rank-none" : Number(item.rank) >= 1 && Number(item.rank) <= 3 ? " rank-medal-" + Number(item.rank) : ""), text: item.rank == null ? "순위 없음" : item.rank + "위" }),
        el("span", { className: "thumb", children: [image] }),
        el("span", {
          className: "rank-main",
          children: [
            el("span", { className: "rank-title", text: item.title }),
            el("span", { className: "rank-meta", text: "작품 " + item.number + " · " + item.grade + " · " + item.artistName })
          ]
        }),
        el("span", { className: "rank-votes", text: item.votes + "표 · 재원생 " + item.studentVotes + " / 외부 " + item.guestVotes })
      ]
    });
  }

  function renderPublish(dash) {
    dom.publish.replaceChildren();
    var button = el("button", {
      className: "btn btn-primary",
      text: dash.resultsPublished ? "결과를 비공개로 전환" : "학생에게 결과 공개",
      attrs: { type: "button" }
    });
    button.addEventListener("click", async function () {
      button.disabled = true;
      var result = await repo.setResultsPublished(!dash.resultsPublished);
      if (!result.ok) {
        showMessage(dom.message, result.message);
        dom.message.className = "alert";
        button.disabled = false;
        return;
      }
      hideMessage(dom.message);
      await renderDashboard();
    });
    dom.publish.append(
      el("p", {
        text: dash.resultsPublished
          ? "학생 화면의 결과는 지금 공개입니다. 전체 상위 5개, 반별 상위 3개만 보입니다."
          : "학생 화면의 결과는 지금 비공개입니다."
      }),
      button
    );
  }

  async function renderDashboard() {
    var dash = await repo.getAdminDashboard();
    dom.stats.replaceChildren(
      statCard("등록 학생", dash.studentCount),
      statCard("재원생 득표 합계", dash.studentVoteCount),
      statCard("외부 방문객 득표 합계", dash.guestVoteCount),
      statCard("등록 작품", dash.overall.length),
      statCard("재원생 투표 완료", dash.votedCount),
      statCard("외부 방문객 투표 완료", dash.guestCount),
      statCard("미참여", dash.notVotedCount),
      statCard("제출된 투표지", dash.ballotCount),
      statCard("배분된 총표", dash.distributedVoteCount)
    );
    renderPublish(dash);
    var guestButton=el("button",{className:"btn btn-ghost",text:dash.guestOpen?"외부인 투표 마감 (현재 ON)":"외부인 투표 허용 (현재 OFF)",attrs:{type:"button"}});
    guestButton.onclick=async function(){guestButton.disabled=true;try{await repo.setGuestOpen(!dash.guestOpen);await renderDashboard();}catch(e){showMessage(dom.message,e.message);guestButton.disabled=false;}};
    var votingButton=el("button",{className:"btn btn-primary",text:dash.votingOpen?"전체 투표 중지 (현재 ON)":"전체 투표 시작 (현재 OFF)",attrs:{type:"button"}});
    votingButton.onclick=async function(){if(!window.confirm(dash.votingOpen?"전체 투표를 중지할까요?":"전체 투표를 시작할까요?"))return;votingButton.disabled=true;guestButton.disabled=true;try{await repo.setVotingOpen(!dash.votingOpen);await renderDashboard();}catch(e){showMessage(dom.message,e.message);votingButton.disabled=false;guestButton.disabled=false;}};
    dom.publish.prepend(el("p",{text:"12월 24일 수동 마감 · 전체 투표와 외부 방문객, 결과 공개는 별도로 제어합니다."}),votingButton);
    dom.publish.append(guestButton);
    currentDash = dash;
    renderSummary();
    renderRanks();
    renderPeople();
  }

  var voteSource="전체 합산";
  var currentDash, rankGroup = "전체", rankQuery = "", rankPage = 1, peoplePage = 1, peopleQuery = "", peopleStatus = "전체";
  var pageSize = 10;
  var peopleType = "전체 유형";
  function typeLabel(p){return p.participantType === "student" ? "미참여 재원생" : p.isGuest ? "외부 방문객" : "기존 투표번호 학생";}
  var peopleGroups = ["초등반","중등반","고등반","외부 방문객"];
  var selectedGroups = new Set();
  function personGroup(p){return p.isGuest || p.grade==="외부 방문객" ? "외부 방문객" : p.grade;}
  function byId(id){ return document.getElementById(id); }
  function top(items,n){ var positive=items.filter(function(x){return x.votes>0;}); return positive.filter(function(x){return x.rank<=n;}); }
  function renderSummary(){
    var target=byId("summary-ranks"); target.replaceChildren();
    [["전체 TOP 5",top(currentDash.overall,5)]].concat(currentDash.grades.map(function(g){return [g.grade+" TOP 3",top(g.items,3)];})).forEach(function(g){
      var list=el("ul",{className:"rank-list"});
      g[1].forEach(function(x){list.appendChild(rankRow(x));});
      if(!g[1].length) list.appendChild(el("li",{text:"아직 득표한 작품이 없습니다."}));
      target.append(el("h3",{text:g[0]}),list);
    });
  }
  function pages(target,count,page,change){
    var max=Math.max(1,Math.ceil(count/pageSize)); target.replaceChildren();
    var nav=el("div",{className:"page-nav"});
    function btn(label,arrow,disabled,next){
      var b=el("button",{className:"btn btn-ghost page-arrow",attrs:{type:"button","aria-label":label,"data-direction":arrow==="‹"?"prev":"next"}});
      b.disabled=disabled; b.onclick=function(){change(next);}; nav.append(b);
    }
    btn("이전 페이지","‹",page===1,page-1);
    nav.append(el("span",{className:"page-number",children:[el("strong",{text:String(page)}),el("span",{text:" / "+max})]}));
    btn("다음 페이지","›",page>=max,page+1);
    target.append(nav);
    target.append(el("span",{className:"page-total",text:"총 "+count+"건"}));
  }
  function renderRanks(){
    if(!currentDash)return;
    var rows=repo.rankWorks(currentDash.works.filter(x=>rankGroup==="전체"||x.grade===rankGroup).map(x=>Object.assign({},x,{votes:voteSource==="재원생"?x.studentVotes:voteSource==="외부 방문객"?x.guestVotes:x.votes})));
    rows=rows.filter(function(x){return [x.title,x.artistName,x.number].join(" ").normalize("NFC").toLowerCase().includes(rankQuery);});
    rankPage=Math.min(rankPage,Math.max(1,Math.ceil(rows.length/pageSize)));
    dom.overall.replaceChildren();
    rows.slice((rankPage-1)*pageSize,rankPage*pageSize).forEach(function(x){dom.overall.append(rankRow(x));});
    if(!rows.length)dom.overall.append(el("li",{text:"검색 결과가 없습니다."}));
    pages(byId("rank-pages"),rows.length,rankPage,function(p){rankPage=p;renderRanks();});
  }
  function renderPeople(){
    if(!currentDash)return;
    var groupRows=currentDash.participation.filter(function(p){return !selectedGroups.size||selectedGroups.has(personGroup(p));});
    var rows=groupRows.filter(function(p){return (peopleType === "전체 유형" || peopleType === typeLabel(p)) && [p.name,personGroup(p),p.phoneLast4 || "",p.studentNumber || ""].join(" ").normalize("NFC").toLowerCase().includes(peopleQuery)&&(peopleStatus==="전체"||(peopleStatus==="완료")===p.voted);});
    var done=groupRows.filter(function(p){return p.voted;}).length;
    byId("people-stats").replaceChildren(statCard("등록 인원",groupRows.length),statCard("완료",done),statCard("미완료",groupRows.length-done),statCard("배분 표",done*3));
    peoplePage=Math.min(peoplePage,Math.max(1,Math.ceil(rows.length/pageSize)));
    dom.people.replaceChildren();
    rows.slice((peoplePage-1)*pageSize,peoplePage*pageSize).forEach(function(p){
      dom.people.append(el("li",{className:"person-row",children:[el("span",{className:p.voted?"status-pill":"status-pill status-wait",text:p.voted?"완료":"미완료"}),el("span",{text:p.name+" · "+personGroup(p)+" · "+(typeLabel(p)==="기존 투표번호 학생" ? "학생번호: "+(p.studentNumber || "—") : typeLabel(p)+" · 번호 뒤 4자리: "+(p.phoneLast4 || "—"))})]}));
    });
    if(!rows.length)dom.people.append(el("li",{className:"empty",text:"조건에 맞는 참여자가 없습니다."}));
    pages(byId("people-pages"),rows.length,peoplePage,function(p){peoplePage=p;renderPeople();});
  }
  function controls(){
    function make(id,options,placeholder,onFilter,onSearch){
      var target=byId(id),select=el("select",{attrs:{"aria-label":"분류 필터"}}),input=el("input",{attrs:{type:"search",placeholder:placeholder,"aria-label":placeholder}});
      options.forEach(function(x){select.append(el("option",{text:x,attrs:{value:x}}));});
      select.onchange=function(){onFilter(select.value);};
      input.oninput=function(){onSearch(input.value.normalize("NFC").trim().toLowerCase());};
      target.className="admin-controls";target.append(select,el("div",{className:"admin-search",children:[input]}));
    }
    make("rank-controls",["전체","초등반","중등반","고등반"],"학생명 / 작품명 / 번호 검색",function(v){rankGroup=v;rankPage=1;renderRanks();},function(v){rankQuery=v;rankPage=1;renderRanks();});
    var source=el("select",{attrs:{"aria-label":"투표 유형"}});
    ["전체 합산","재원생","외부 방문객"].forEach(x=>source.append(el("option",{text:x,attrs:{value:x}})));
    source.onchange=function(){voteSource=source.value;rankPage=1;renderRanks();};
    byId("rank-controls").append(source);
    make("people-controls",["전체","완료","미완료"],"이름 / 반 / 번호 뒤 4자리 검색",function(v){peopleStatus=v;peoplePage=1;renderPeople();},function(v){peopleQuery=v;peoplePage=1;renderPeople();});
    byId("people-controls").querySelector("select").options[0].textContent="전체 상태";
    var typeSelect=el("select",{attrs:{"aria-label":"참여 유형"}});
    ["전체 유형","기존 투표번호 학생","미참여 재원생","외부 방문객"].forEach(x=>typeSelect.append(el("option",{text:x,attrs:{value:x}})));
    typeSelect.onchange=function(){peopleType=typeSelect.value;peoplePage=1;renderPeople();};
    byId("people-controls").append(typeSelect);
    var filters=byId("people-groups");
    ["전체"].concat(peopleGroups).forEach(function(g){
      var b=el("button",{className:"group-filter",text:g,attrs:{type:"button","aria-pressed":String(g==="전체")}});
      b.onclick=function(){
        if(g==="전체")selectedGroups.clear();
        else if(selectedGroups.has(g))selectedGroups.delete(g);
        else selectedGroups.add(g);
        if(selectedGroups.size===peopleGroups.length)selectedGroups.clear();
        Array.from(filters.children).forEach(function(x){x.setAttribute("aria-pressed",String(x.textContent==="전체"?!selectedGroups.size:selectedGroups.has(x.textContent)));});
        peoplePage=1;renderPeople();
      };filters.append(b);
    });
    document.querySelectorAll("[data-tab]").forEach(function(b){b.onclick=function(){
      var tab=b.dataset.tab;
      ["summary","overall","people"].forEach(function(k){byId("admin-"+k).hidden=k!==tab;});
      byId("admin-reset").hidden=tab!=="people";
      document.querySelectorAll("[data-tab]").forEach(function(x){x.setAttribute("aria-pressed",String(x===b));});
    };});
  }

  async function enterApp() {
    sessionStorage.setItem(flagKey, "1");
    showApp(true);
    await renderDashboard();
  }

  function bind() {
    dom.form.addEventListener("submit", async function (event) {
      event.preventDefault();
      hideMessage(dom.error);
      var code = dom.code.value;
      if (!code.trim()) {
        showMessage(dom.error, "관리자 코드를 입력해 주세요.");
        return;
      }
      dom.enter.disabled = true;
      try {
        var result = await repo.verifyAdminDemo(code);
        if (!result.ok) {
          showMessage(dom.error, result.message);
          return;
        }
        dom.code.value = "";
        await enterApp();
      } catch (error) {
        showMessage(dom.error, "기록을 불러오지 못했습니다. 다시 시도해 주세요.");
      } finally {
        dom.enter.disabled = false;
      }
    });

    dom.refresh.addEventListener("click", async function () {
      hideMessage(dom.message);
      try {
        await renderDashboard();
      } catch (error) {
        dom.message.className = "alert";
        showMessage(dom.message, "기록을 불러오지 못했습니다.");
      }
    });

    dom.exit.addEventListener("click", function () {
      sessionStorage.removeItem(flagKey);
      repo.logoutAdmin();
      showApp(false);
    });

    dom.resetOpen.addEventListener("click", function () {
      dom.resetCode.value = "";
      hideMessage(dom.resetError);
      if (!dom.resetDialog.open) dom.resetDialog.showModal();
      dom.resetCode.focus();
    });
    dom.resetCancel.addEventListener("click", function () {
      if (!resetting) dom.resetDialog.close();
    });
    dom.resetConfirm.addEventListener("click", async function () {
      if (resetting) return;
      hideMessage(dom.resetError);
      var code = dom.resetCode.value;
      if (!code.trim()) {
        showMessage(dom.resetError, "초기화 비밀번호를 입력해 주세요.");
        dom.resetCode.focus();
        return;
      }
      resetting = true;
      dom.resetConfirm.disabled = true;
      dom.resetCancel.disabled = true;
      dom.resetCode.disabled = true;
      dom.resetConfirm.textContent = "지우는 중…";
      try {
        var result = await repo.resetRecords(code);
        if (!result || !result.ok) {
          showMessage(dom.resetError, result && result.message || "초기화하지 못했습니다.");
          return;
        }
        dom.resetDialog.close();
        dom.message.className = "notice";
        showMessage(dom.message, "투표 기록을 초기화했습니다. 투표 중지 및 결과 비공개 상태입니다.");
        try { await renderDashboard(); }
        catch (error) { showMessage(dom.message, "초기화는 완료됐습니다. 최신 기록을 다시 불러와 주세요."); }
      } catch (error) {
        showMessage(dom.resetError, "초기화 결과를 확인하지 못했습니다. 관리자 기록을 확인해 주세요.");
      } finally {
        resetting = false;
        dom.resetCode.value = "";
        dom.resetCode.disabled = false;
        dom.resetConfirm.disabled = false;
        dom.resetCancel.disabled = false;
        dom.resetConfirm.textContent = "기록 지우기";
        if (dom.resetDialog.open) dom.resetCode.focus();
      }
    });
    dom.resetDialog.addEventListener("cancel", function (event) {
      if (resetting) event.preventDefault();
    });
    dom.resetDialog.addEventListener("close", function () {
      dom.resetCode.value = "";
      hideMessage(dom.resetError);
    });

    window.addEventListener("storage", function (event) {
      if (event.key === repo.storageKey && !dom.app.hidden) {
        renderDashboard().catch(function () {
          dom.message.className = "alert";
          showMessage(dom.message, "기록을 불러오지 못했습니다.");
        });
      }
    });
  }

  controls();
  bind();
  if (sessionStorage.getItem(flagKey) === "1") {
    enterApp().catch(function () {
      sessionStorage.removeItem(flagKey);
      repo.logoutAdmin();
      showApp(false);
      showMessage(dom.error, "기록을 불러오지 못했습니다.");
    });
  }
})();
