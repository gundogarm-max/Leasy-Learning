import {describe,expect,it} from "vitest";
import {csvTemplate,parseCsv,parseCue,validateCatalogPack,type PackInput} from "../../src/lib/catalog-csv";

const pack=():PackInput=>({
  courses:csvTemplate("courses")+'leasing,sample,en-US,"Example, course","Line 1\nLine 2",false,\r\n',
  lessons:csvTemplate("lessons")+'sample,en-US,first,Introduction,1,welcome,Welcome,1,\r\n',
  questions:csvTemplate("questions")+'sample,en-US,welcome,timed,01:30,1,Sample?,Yes,No,,,,,1,Feedback\r\n',
});
describe("spreadsheet intake",()=>{
  it("handles a BOM, quoted commas, multiline cells and escaped quotes",()=>{
    expect(parseCsv('\uFEFFa,b\r\n"hello, ""world""","line 1\nline 2"\r\n')).toEqual([{line:1,cells:["a","b"]},{line:2,cells:['hello, "world"',"line 1\nline 2"]}]);
  });
  it("validates an unfilmed course and timed question",()=>{
    const result=validateCatalogPack(pack());
    expect(result.issues).toEqual([]);
    expect(result.courses[0].title).toBe("Example, course");
    expect(result.lessons[0].video).toBe("");
    expect(result.questions[0].cue).toBe(90);
  });
  it("accepts header-only questions and lesson files",()=>{
    const p=pack();p.questions=csvTemplate("questions");p.lessons=csvTemplate("lessons");
    const result=validateCatalogPack(p);expect(result.issues).toEqual([]);expect(result.questions).toEqual([]);
  });
  it("rejects unknown lessons, duplicate positions, invalid options and invalid timestamps",()=>{
    const p=pack();p.questions+=
      "sample,en-US,missing,timed,01:30,2,Sample?,Yes,No,,,,,1,F\n"+
      "sample,en-US,welcome,timed,01:30,1,Sample?,Yes,No,,,,,1,F\n"+
      "sample,en-US,welcome,video-end,,3,Sample?,Yes,YES,,,,,1,F\n"+
      "sample,en-US,welcome,timed,01:70,4,Sample?,Yes,No,,,,,1,F\n";
    expect(validateCatalogPack(p).issues.map(i=>i.row)).toEqual([3,4,5,6]);
  });
  it("rejects unknown course references, inconsistent module positions and paths",()=>{
    const p=pack();p.lessons+="sample,en-US,other,Other,1,lesson2,Other,1,test.mp4\n"+
      "sample,en-US,first,Introduction,1,lesson3,Other,2,../secret.mp4\n"+
      "unknown,en-US,first,Introduction,1,lesson4,Other,3,\n";
    expect(validateCatalogPack(p).issues.filter(i=>i.file==="lessons").map(i=>i.row)).toEqual([3,4,5]);
  });
  it("rejects malformed CSV and unexpected headers",()=>{
    expect(()=>parseCsv('a,"bad')).toThrow("Unclosed");
    expect(()=>parseCsv("a".repeat(1024*1024+1))).toThrow("1 MiB");
    const p=pack();p.courses="a,b\n1,2";expect(validateCatalogPack(p).issues[0]).toMatchObject({file:"courses",row:1});
  });
  it("parses seconds and timecodes using strict range checks",()=>{
    expect(["90","1:30","01:00:00","0","1:60","-5","1.5","25:00:00"].map(parseCue)).toEqual([90,90,3600,null,null,null,null,null]);
  });
});
