import { NextResponse } from 'next/server';
import { probeAll, type ProbeResult } from '@/lib/probes';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const results = await probeAll();

    // Aggregate health by environment
    const byEnvironment: Record<string, ProbeResult> = {};
    for (const res of results) {
      byEnvironment[res.environment] = res;
      // Alias common synonyms in tracker
      if (res.environment === 'Pre-Prod') {
        byEnvironment['Pre-Prod (India)'] = res;
      }
      if (res.environment === 'Production (Ankura)') {
        byEnvironment['Production'] = res;
      }
      if (res.environment === 'Production (Neotia/Babyjoy)') {
        byEnvironment['Production (Neotia)'] = res;
      }
    }

    return NextResponse.json(
      {
        probed_at: new Date().toISOString(),
        total_probed: results.length,
        clusters: results,
        by_environment: byEnvironment,
      },
      {
        status: 200,
        headers: {
          'Cache-Control': 'public, s-maxage=120, stale-while-revalidate=300',
          'Content-Type': 'application/json',
        },
      }
    );
  } catch (error: any) {
    console.error('Error probing cluster health:', error);
    return NextResponse.json(
      { error: 'Failed to probe cluster health', details: error?.message },
      { status: 500 }
    );
  }
}
