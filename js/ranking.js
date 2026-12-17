(function () {
  "use strict";

  /**
   * 테스트용 임시 동점 규칙입니다.
   * 나중에 규칙을 바꿀 때는 이 파일만 수정하면 됩니다.
   *
   * - 득표수가 같으면 같은 순위입니다.
   * - 다음 순위는 건너뜁니다. 예: 1위, 1위, 3위.
   * - 0표인 작품은 수상 순위에 넣지 않습니다.
   * - 공개 경계의 득표수와 같은 작품은 모두 포함합니다.
   *   그래서 상위 5개, 상위 3개보다 많아질 수 있습니다.
   */

  var PUBLIC_OVERALL_LIMIT = 5;
  var PUBLIC_GRADE_LIMIT = 3;

  function compareByNumber(a, b) {
    return String(a.number).localeCompare(String(b.number), "ko", { numeric: true });
  }

  function rankVotedWorks(entries) {
    var ranked = entries
      .filter(function (entry) {
        return entry.votes > 0;
      })
      .slice()
      .sort(function (a, b) {
        if (b.votes !== a.votes) return b.votes - a.votes;
        return compareByNumber(a, b);
      });

    var lastVotes = null;
    var lastRank = 0;

    return ranked.map(function (entry, index) {
      var rank = entry.votes === lastVotes ? lastRank : index + 1;
      lastVotes = entry.votes;
      lastRank = rank;
      return Object.assign({}, entry, { rank: rank });
    });
  }

  function takeTopIncludingTies(ranked, limit) {
    if (!ranked.length || limit < 1) return [];
    if (ranked.length <= limit) return ranked.slice();
    var boundaryVotes = ranked[limit - 1].votes;
    return ranked.filter(function (entry) {
      return entry.votes >= boundaryVotes;
    });
  }

  window.AniwinVote = window.AniwinVote || {};
  window.AniwinVote.ranking = {
    PUBLIC_OVERALL_LIMIT: PUBLIC_OVERALL_LIMIT,
    PUBLIC_GRADE_LIMIT: PUBLIC_GRADE_LIMIT,
    compareByNumber: compareByNumber,
    rankVotedWorks: rankVotedWorks,
    takeTopIncludingTies: takeTopIncludingTies
  };
})();
