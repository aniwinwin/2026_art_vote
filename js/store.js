(function () {
'use strict';
var root=window.AniwinVote, ranking=root.ranking;
var url='https://lyaoyvbmzancafvcldnj.supabase.co';
var key='sb_publishable_gZR0XH_7H3nJePo2rPnrfg_CHy6qras';
var eventId='aniwin-winter-2026', studentKey=eventId+'-student-token', adminKey=eventId+'-admin-token';
var groups=['초등반','중등반','고등반'];
async function rpc(name,args){
 var response;
 try {response=await fetch(url+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:key,'Content-Type':'application/json'},body:JSON.stringify(Object.assign({p_event_id:eventId},args||{}))});}
 catch(e){throw new Error('인터넷 연결을 확인해 주세요.');}
 var data=await response.json();
 if(!response.ok) throw new Error('Supabase 설정을 확인해 주세요. ('+response.status+')');
 return data;
}
var catalogPromise;
function catalog(){if(!catalogPromise) catalogPromise=rpc('vote_catalog').then(function(d){if(!d)throw new Error('행사를 찾을 수 없습니다.');return d;}).catch(function(e){catalogPromise=null;throw e;});return catalogPromise;}
async function status(){var token=sessionStorage.getItem(studentKey);if(!token)return null;var d=await rpc('vote_student_status',{p_token:token});if(!d||!d.ok){sessionStorage.removeItem(studentKey);throw new Error('접속 시간이 만료됐습니다. 다시 접속해 주세요.');}return d;}
async function admin(action){var d=await rpc('vote_admin_action',{p_token:sessionStorage.getItem(adminKey)||'',p_action:action});if(!d||!d.ok)throw new Error(d&&d.message||'관리자 코드를 다시 입력해 주세요.');return d;}
function work(a){return {id:a.id,number:a.number,title:a.title,artistName:a.artist_name,grade:a.grade,previewImage:a.preview_image,fullImage:a.full_image,votes:Number(a.votes),guestVotes:Number(a.guestVotes||0),studentVotes:Number(a.votes)-Number(a.guestVotes||0)};}
function ranks(works){var ranked=ranking.rankVotedWorks(works),ids=new Set(ranked.map(function(a){return a.id;}));return ranked.concat(works.filter(function(a){return !ids.has(a.id);}).map(function(a){return Object.assign({},a,{rank:null});})).map(function(a){return Object.assign({},a,{image:a.previewImage});});}
root.repository={
 rankWorks:ranks,
 storageKey:'aniwin-online-v02',
 listArtworks:async function(){return (await catalog()).artworks;},
 listGrades:function(){return groups.slice();},
 verifyStudent:async function(name,code){var d=await rpc('vote_student_login',{p_name:name.normalize('NFC').trim(),p_code:code.trim()});if(d.ok)sessionStorage.setItem(studentKey,d.token);return d;},
 verifyGuest:async function(name,code){var d=await rpc('vote_guest_login',{p_name:name.normalize('NFC').trim(),p_code:code.trim()});if(d.ok)sessionStorage.setItem(studentKey,d.token);return d;},
 verifyEnrolled:async function(name,code,grade){var d=await rpc('vote_enrolled_login',{p_name:name.normalize('NFC').trim(),p_code:code.trim(),p_grade:grade});if(d.ok)sessionStorage.setItem(studentKey,d.token);return d;},
 getVotingState:async function(){return rpc('vote_operation_status');},
 setVotingOpen:async function(on){return admin(on?'voting_on':'voting_off');},
 setGuestOpen:async function(on){return admin(on?'guest_on':'guest_off');},
 getStudentProfile:async function(id){var d=await status();return d&&d.student.id===id?d.student:null;},
 hasVoted:async function(){var d=await status();if(!d)throw new Error('다시 접속해 주세요.');return d.voted;},
 submitBallot:async function(payload){return rpc('vote_submit',{p_token:sessionStorage.getItem(studentKey)||'',p_artwork_1:payload.artworkIds[0],p_artwork_2:payload.artworkIds[1],p_artwork_3:payload.artworkIds[2]});},
 isResultsPublished:async function(){var d=await rpc('vote_catalog');return !!(d&&d.published);},
 getStudentResults:async function(){var data=await rpc('vote_public_results');data.grades.sort(function(a,b){return groups.indexOf(a.grade)-groups.indexOf(b.grade);});return data;},
 verifyAdminDemo:async function(code){var d=await rpc('vote_admin_login',{p_code:code});if(d.ok)sessionStorage.setItem(adminKey,d.token);return d;},
 getAdminDashboard:async function(){var d=await admin('dashboard'),works=d.artworks.map(work),people=d.participants,grades=groups,n=people.filter(function(a){return a.voted;}).length;return {studentCount:people.filter(a=>!a.isGuest).length,votedCount:people.filter(a=>!a.isGuest&&a.voted).length,notVotedCount:people.filter(a=>!a.isGuest&&!a.voted).length,guestCount:people.filter(a=>a.isGuest&&a.voted).length,guestOpen:d.guestOpen,votingOpen:d.votingOpen,studentVoteCount:works.reduce((sum,a)=>sum+a.studentVotes,0),guestVoteCount:works.reduce((sum,a)=>sum+a.guestVotes,0),works:works,ballotCount:Number(d.ballotCount),distributedVoteCount:works.reduce(function(sum,a){return sum+a.votes;},0),resultsPublished:d.resultsPublished,overall:ranks(works),grades:grades.map(function(g){return {grade:g,items:ranks(works.filter(function(a){return a.grade===g;}))};}),participation:people};},
 setResultsPublished:async function(on){try{await admin(on?'publish':'unpublish');return {ok:true};}catch(e){return {ok:false,message:e.message};}},
 resetRecords:async function(code){return rpc('vote_admin_reset',{p_token:sessionStorage.getItem(adminKey)||'',p_reset_code:code});},
 logoutStudent:function(){sessionStorage.removeItem(studentKey);},
 logoutAdmin:function(){sessionStorage.removeItem(adminKey);}
};
})();
