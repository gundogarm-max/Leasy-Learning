import {describe,expect,it} from "vitest";
import {normalizeWebsite} from "../../src/lib/website-url";
import {companyWebsite} from "../../src/lib/phase-one-validation";

describe("optional company website",()=>{
  it.each([["example.com","https://example.com/"],["www.example.com","https://www.example.com/"],[" https://example.com ","https://example.com/"],["http://example.com/path","http://example.com/path"],["",""]])("normalizes %s",(input,expected)=>{
    expect(normalizeWebsite(input)).toBe(expected);
    expect(companyWebsite.parse(input)).toBe(expected);
  });
  it.each(["example","https://","not a URL","javascript:alert(1)","ftp://example.com","https://user:secret@example.com","//example.com","https://-bad.example","https://example.com\\other"])("rejects %s",(input)=>{
    expect(normalizeWebsite(input)).toBeNull();
    expect(companyWebsite.safeParse(input).success).toBe(false);
  });
});
