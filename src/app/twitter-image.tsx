import { ImageResponse } from 'next/og';

export const runtime = 'edge';

export const alt = 'EventRadar — Tech Events, University Exams & Hackathons in Dhaka, Bangladesh';
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = 'image/png';

export default async function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          height: '100%',
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          backgroundColor: '#070a12',
          backgroundImage:
            'radial-gradient(circle at 10% 20%, rgba(59, 130, 246, 0.18) 0%, transparent 40%), radial-gradient(circle at 90% 80%, rgba(16, 185, 129, 0.15) 0%, transparent 45%), radial-gradient(circle at 50% 50%, rgba(99, 102, 241, 0.1) 0%, transparent 50%)',
          padding: '56px 64px',
          fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
          color: '#ffffff',
          boxSizing: 'border-box',
        }}
      >
        {/* Top Header Row */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            width: '100%',
          }}
        >
          {/* Brand Logo & Name */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div
              style={{
                width: '48px',
                height: '48px',
                borderRadius: '14px',
                backgroundColor: 'rgba(59, 130, 246, 0.2)',
                border: '2px solid rgba(59, 130, 246, 0.5)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '24px',
              }}
            >
              📡
            </div>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span
                style={{
                  fontSize: '28px',
                  fontWeight: 900,
                  letterSpacing: '-0.5px',
                  color: '#ffffff',
                }}
              >
                Event<span style={{ color: '#3b82f6' }}>Radar</span>
              </span>
              <span
                style={{
                  fontSize: '12px',
                  fontFamily: 'monospace',
                  color: '#94a3b8',
                  letterSpacing: '0.5px',
                }}
              >
                DHAKA · BANGLADESH
              </span>
            </div>
          </div>

          {/* Live Status Badge */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '8px 18px',
              borderRadius: '9999px',
              backgroundColor: 'rgba(16, 185, 129, 0.15)',
              border: '1px solid rgba(16, 185, 129, 0.4)',
              color: '#34d399',
              fontSize: '13px',
              fontFamily: 'monospace',
              fontWeight: 700,
            }}
          >
            <div
              style={{
                width: '8px',
                height: '8px',
                borderRadius: '9999px',
                backgroundColor: '#10b981',
              }}
            />
            LIVE RADAR ACTIVE · UTC+6
          </div>
        </div>

        {/* Center Hero Content */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', maxWidth: '1000px' }}>
          <div
            style={{
              fontSize: '52px',
              fontWeight: 900,
              lineHeight: 1.15,
              letterSpacing: '-1.5px',
              color: '#ffffff',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <span>Tech Events, University Exams</span>
            <span
              style={{
                backgroundImage: 'linear-gradient(90deg, #60a5fa, #34d399)',
                backgroundClip: 'text',
                WebkitBackgroundClip: 'text',
                color: 'transparent',
              }}
            >
              & Hackathons in Dhaka
            </span>
          </div>

          <p
            style={{
              fontSize: '20px',
              color: '#94a3b8',
              lineHeight: 1.45,
              margin: 0,
              maxWidth: '880px',
            }}
          >
            Fast, zero-latency radar for upcoming BUET, NSU, BRACU, DU, AIUB exams, quizzes, midterms, dev meetups, and national hackathons.
          </p>
        </div>

        {/* Bottom Feature Tags & URL */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            width: '100%',
            paddingTop: '24px',
            borderTop: '1px solid rgba(255, 255, 255, 0.1)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            {['🎓 Exams & Quizzes', '⚡ Hackathons', '👥 Meetups', '🛡️ CTFs & Cyber', '🌐 DevFest & PyCon'].map(
              (tag, idx) => (
                <div
                  key={idx}
                  style={{
                    padding: '8px 14px',
                    borderRadius: '12px',
                    backgroundColor: 'rgba(255, 255, 255, 0.06)',
                    border: '1px solid rgba(255, 255, 255, 0.12)',
                    fontSize: '13px',
                    fontWeight: 600,
                    color: '#e2e8f0',
                  }}
                >
                  {tag}
                </div>
              )
            )}
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              fontSize: '15px',
              fontFamily: 'monospace',
              color: '#60a5fa',
              fontWeight: 700,
            }}
          >
            eventradar.dev
          </div>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
