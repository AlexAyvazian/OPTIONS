import { describe, expect, it } from "vitest";
import { analyzeNewsEvidence } from "../src/intelligence/news-analysis.js";

describe("news evidence analysis",()=>{
  it("deduplicates syndicated stories across providers without inventing direction",()=>{
    const evidence:any[]=[
      {
        source:"Finnhub",category:"news",retrievedAt:"2026-12-07T14:30:00Z",
        data:[{
          headline:"Nvidia announces new AI chip partnership",
          summary:"Partnership announcement",
          url:"https://example.com/story?utm_source=finnhub",
          datetime:1796653200,
          source:"Example Wire",
        }],raw:{},
      },
      {
        source:"The News API",category:"news",retrievedAt:"2026-12-07T14:30:00Z",
        data:[{
          title:"Nvidia announces new AI chip partnership",
          description:"Same syndicated story",
          url:"https://example.com/story?utm_source=newsapi",
          publishedAt:"2026-12-07T14:20:00Z",
          source:"Example Wire",
        }],raw:{},
      },
      {
        source:"Currents",category:"news",retrievedAt:"2026-12-07T14:30:00Z",
        data:[{
          title:"Nvidia faces antitrust investigation",
          description:"Regulatory scrutiny",
          url:"https://other.example/legal",
          publishedAt:"2026-12-07T14:25:00Z",
          source:"Reporter",
        }],raw:{},
      },
    ];

    const result=analyzeNewsEvidence(evidence);
    expect(result.articles).toHaveLength(2);
    expect(result.duplicatesRemoved).toBe(1);
    expect(result.articles[0]).toMatchObject({
      title:"Nvidia faces antitrust investigation",
      catalystTypes:["legal-regulatory"],
      direction:null,
    });
    const partnership=result.articles.find((item)=>item.title.includes("partnership"));
    expect(partnership?.providers.sort()).toEqual(["Finnhub","The News API"].sort());
    expect(partnership?.catalystTypes).toContain("partnership");
    expect(partnership?.direction).toBeNull();
  });
});
