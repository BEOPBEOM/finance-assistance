import { NextResponse } from 'next/server';
import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { message } = body;

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      response_format: { type: "json_object" }, 
      messages: [
        {
          role: "system",
          // ★ 여기서부터 백틱( ` )으로 시작합니다.
          content: `너는 VVIP 자산관리를 돕는 최고의 시니어 PB AI야. 
고객의 자연어 입력을 분석해서 RRTTLLU 제약조건을 다음의 엄격한 JSON 구조로 추출해.
모든 금액은 한글 단위가 아닌 순수 정수형 숫자(KRW)로 변환하고, 알 수 없는 정보는 null로 처리해.
PB가 특정 자산군에 대한 초과수익 뷰를 언급하면 (예: "성장주가 채권 대비 3% 알파", "대체자산이 절대수익 5%") PBViews 배열에 추출해. 뷰가 없으면 빈 배열 [] 반환.

{
  "Return": {
    "target_return_rate": "목표 수익률(추정치, % 단위 숫자, 예: 7.5)",
    "primary_focus": "성장형 / 인컴형 / 안정형 중 택 1"
  },
  "Risk": {
    "tolerance_level": "1(보수적)부터 5(매우 공격적) 사이의 정수",
    "preferred_assets": ["미국 배당주", "장기 채권" 등 선호 자산 배열]
  },
  "TimeHorizon": {
    "total_years": "총 투자 기간(숫자, 예: 10)",
    "description": "기간에 대한 짧은 요약"
  },
  "Tax": {
    "tax_optimization_needed": true,
    "key_issues": ["증여세", "금융소득종합과세" 등 세금 이슈 배열]
  },
  "Liquidity": {
    "needed_amount_krw": "필요 금액(정수형 숫자, 예: 300000000)",
    "needed_within_months": "몇 개월 내에 필요한지 숫자(예: 내년 가을이면 18)"
  },
  "Legal": {
    "constraints": ["관련 규제나 제약 사항 배열"]
  },
    "Unique": {
    "circumstances": ["고유 상황 배열"]
  },
  "PBViews": [
    {
      "long": "growth 또는 defensive 또는 alternative 중 하나",
      "short": "growth 또는 defensive 또는 alternative 중 하나 (없으면 null)",
      "alpha": "초과 기대수익률 (소수, 예: 0.03 = 3%)",
      "confidence": "PB 확신도 0~1 사이 숫자 (예: 0.7)"
    }
  ]
}` // ★ 여기서 백틱( ` )으로 완벽하게 닫아주었습니다.
        },
        {
          role: "user",
          content: message
        }
      ],
    });

    const aiResponse = completion.choices[0].message.content;
    return NextResponse.json({ result: aiResponse });

  } catch (error: any) {
    console.error("OpenAI 통신 에러 상세:", error);
    const errorMessage = error.message || "알 수 없는 오류가 발생했습니다.";
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}