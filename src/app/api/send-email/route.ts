import { NextResponse } from 'next/server';

/**
 * Local-only email simulator for the Rental OS demo.
 * It intentionally does not contact Resend, SMTP, a database, or any external service.
 */
export async function POST(request: Request) {
  let payload: unknown = null;
  try {
    payload = await request.json();
  } catch {
    payload = null;
  }

  return NextResponse.json({
    success: true,
    mode: 'static-demo',
    message: 'Email recorded locally for demo mode.',
    payload,
  });
}
