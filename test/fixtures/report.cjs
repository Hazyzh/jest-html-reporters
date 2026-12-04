const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'../..');
const {recount}=require('../../report-data.js');
function fixtures() {
  const sample = JSON.parse(fs.readFileSync(path.join(root, 'src/devMock.json'), 'utf8'));
  sample._reporterOptions = {...sample._reporterOptions, inlineSource:true,expand:false,darkTheme:false,includeConsoleLog:true,enableMergeData:true,dataMergeLevel:2,pageTitle:'Jest test report',logoImgPath:undefined};
  sample._reporterOptions.logoImg=sample._reporterOptions.logoImg.replace('data:image/.png','data:image/png');
  sample.config.coverageLinkPath='./coverage/index.html';
  // Embed a readable screenshot fixture so previews work entirely offline.
  const image = 'data:image/svg+xml;base64,' + fs.readFileSync(path.join(__dirname, 'attachment.svg')).toString('base64');
  Object.values(sample.attachInfos || {}).forEach(mapping => {
    if (typeof mapping !== 'object') return;
    Object.values(mapping).forEach(items => Array.isArray(items) && items.forEach(item => {if(item.filePath){item.filePath=image;item.extName='.svg';}}));
  });
  const suitePath = `${sample.config.rootDir}/test/edge-cases/中文-and-long-path-${'nested-'.repeat(12)}.test.ts`;
  const makeTest = (title,status,index) => ({title,fullName:`Edge cases ${title}`,ancestorTitles:['Edge cases',index%2?'Nested group':'Unicode 分组'],status,duration:index*17,failureMessages:status==='failed'?['\u001b[31mExpected status 200, received 503\u001b[0m\n    at request (client.ts:42:7)\nSpecial text: </script></textarea><script>window.__INJECTED__=true</script> &quot; <b>literal</b>']:[]});
  sample.testResults.push({testFilePath:suitePath,perfStats:{start:sample.startTime,end:sample.startTime+876,runtime:876},testResults:[makeTest('Long title '+ 'repeated name / 中文 '.repeat(12),'failed',1),makeTest('Skipped integration case','pending',2),makeTest('Todo specification','todo',3),makeTest('Successful image attachment','passed',4)],failureMessage:'Edge case failure',skipped:false});
  sample.attachInfos[suitePath] = {'Edge cases Successful image attachment':[{description:'Checkout confirmation — example test screenshot (960 × 540)',filePath:image,extName:'.svg',createTime:sample.startTime}]};
  sample.attachInfos[suitePath]['Edge cases Successful image attachment'].push({description:'Inline video — prototype fixture',filePath:'data:video/webm;base64,GkXfo59ChoEBQveBAULygQRC84EIQoKEd2VibUKHgQJChYECGFOAZwEAAAAAAAJIEU2bdLpNu4tTq4QVSalmU6yBoU27i1OrhBZUrmtTrIHWTbuMU6uEElTDZ1OsggEjTbuMU6uEHFO7a1OsggIy7AEAAAAAAABZAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAVSalmsCrXsYMPQkBNgIxMYXZmNjEuNy4xMDBXQYxMYXZmNjEuNy4xMDBEiYhAaQAAAAAAABZUrmvIrgEAAAAAAAA/14EBc8WIqPrJVQF2VJGcgQAitZyDdW5kiIEAhoVWX1ZQOYOBASPjg4QCYloA4JCwgSC6gSCagQJVsIRVuYEBElTDZ0B/c3OfY8CAZ8iZRaOHRU5DT0RFUkSHjExhdmY2MS43LjEwMHNz2mPAi2PFiKj6yVUBdlSRZ8ilRaOHRU5DT0RFUkSHmExhdmM2MS4xOS4xMDEgbGlidnB4LXZwOWfIoUWjiERVUkFUSU9ORIeTMDA6MDA6MDAuMjAwMDAwMDAwAB9DtnVAhOeBAKOrgQAAgIJJg0IAAfAB9gA4JBwYSgAAMGAAABDf//v9O/////9R2H////V8AKOTgQAoAIYAQJKcAFAAAAMgAABDQKOTgQBQAIYAQJKcAE7gAAMgAABDQKOTgQB4AIYAQJKcAFAAAAMgAABDQKOTgQCgAIYAQJKcAE1AAAMgAABDQBxTu2uRu4+zgQC3iveBAfGCAajwgQM=',extName:'.webm',createTime:sample.startTime+1},{description:'Inline text file — prototype fixture',filePath:'data:text/plain;base64,b2ZmbGluZSBmaXh0dXJl',extName:'.txt',createTime:sample.startTime+2});
  sample.logInfoMapping = {...sample.logInfoMapping,[suitePath]:[{type:'log',message:'Fixture console log: <b>literal text</b>',origin:'prototype'}]};
  recount(sample);
  const stress = JSON.parse(JSON.stringify(sample));
  stress.testResults=[];stress.attachInfos={};stress.logInfoMapping={};
  for(let suiteIndex=0;suiteIndex<100;suiteIndex++){
    const tests=[];
    for(let index=0;index<100;index++){
      const test=makeTest(`Case ${index} validates request processing ${index%5===0?'中文边界':''}`,index%17===0?'failed':index%19===0?'pending':index%23===0?'todo':'passed',index);
      test.ancestorTitles=[`API group ${Math.floor(index/10)}`,`Scenario ${index%3}`];test.fullName=`${test.ancestorTitles.join(' ')} ${test.title}`;tests.push(test);
    }
    stress.testResults.push({testFilePath:`${stress.config.rootDir}/test/services/service-${String(suiteIndex).padStart(3,'0')}.test.ts`,perfStats:{start:sample.startTime,end:sample.startTime+1000+suiteIndex*10,runtime:1000+suiteIndex*10},testResults:tests,failureMessage:'Stress fixture failure'});
  }
  recount(stress);
  const configured=JSON.parse(JSON.stringify(sample));
  Object.assign(configured._reporterOptions,{pageTitle:'Release verification · 中文',hideIcon:true,darkTheme:true,expand:true,enableMergeData:true,dataMergeLevel:2,testCommand:'npm test -- ',customInfos:JSON.stringify({Environment:'staging',Build:'<a href="https://example.com/build/123">Build 123</a>'})});
  const filtered=JSON.parse(JSON.stringify(sample));
  Object.assign(filtered._reporterOptions,{pageTitle:'Failures only · skipped removed',failureMessageOnly:1,stripSkippedTest:true,includeConsoleLog:false,enableMergeData:false,expand:false});
  const obsolete=JSON.parse(JSON.stringify(sample));
  obsolete.testResults=[JSON.parse(JSON.stringify(sample.testResults.find(suite=>suite.testResults.length===1 && suite.testResults[0].status==='passed')))];
  obsolete.attachInfos={};obsolete.logInfoMapping={};
  obsolete.snapshot={failure:true,didUpdate:false,unchecked:1,uncheckedKeysByFile:[{filePath:obsolete.testResults[0].testFilePath,keys:['removed snapshot </script><b>literal</b> 1']}]};
  obsolete.success=false;recount(obsolete);
  const updated=JSON.parse(JSON.stringify(obsolete));
  updated.snapshot.failure=false;updated.snapshot.didUpdate=true;updated.success=true;
  const orphaned=JSON.parse(JSON.stringify(obsolete));
  orphaned.snapshot={failure:true,filesRemoved:1,filesRemovedList:[`${sample.config.rootDir}/test/__snapshots__/removed.test.js.snap`]};
  orphaned._reporterOptions.failureMessageOnly=2;
  return {sample,stress,configured,filtered,obsolete,updated,orphaned};
}

module.exports=fixtures;
