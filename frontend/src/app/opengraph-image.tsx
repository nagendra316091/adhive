import { ImageResponse } from 'next/og';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const alt = 'AdHive — Creative Ads Marketplace';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

// NOTE: @vercel/og uses Satori which requires `display: flex` (or `none`) on
// EVERY element that has more than one child — text + element mixes count too.
export default async function OG() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          background: 'linear-gradient(135deg, #0a0a0f 0%, #1a1530 55%, #2a1746 100%)',
          color: 'white',
          padding: '72px',
          fontFamily: 'Inter, sans-serif',
          position: 'relative',
        }}
      >
        {/* Glow accents */}
        <div
          style={{
            position: 'absolute',
            top: -200,
            right: -200,
            width: 500,
            height: 500,
            background: 'radial-gradient(circle, rgba(168,85,247,0.45), transparent 70%)',
            display: 'flex',
          }}
        />
        <div
          style={{
            position: 'absolute',
            bottom: -240,
            left: -180,
            width: 540,
            height: 540,
            background: 'radial-gradient(circle, rgba(99,102,241,0.35), transparent 70%)',
            display: 'flex',
          }}
        />

        {/* Logo lockup */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
          <div
            style={{
              width: 68,
              height: 68,
              borderRadius: 18,
              background: 'linear-gradient(135deg, #6366f1, #a855f7)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 38,
              fontWeight: 800,
            }}
          >
            A
          </div>
          <div style={{ display: 'flex', fontSize: 40, fontWeight: 700, letterSpacing: -0.5 }}>
            AdHive
          </div>
        </div>

        {/* Heading block */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            marginTop: 'auto',
            gap: 18,
          }}
        >
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              fontSize: 84,
              fontWeight: 800,
              lineHeight: 1.05,
              letterSpacing: -2,
              maxWidth: 980,
              gap: '0 18px',
            }}
          >
            <span style={{ display: 'flex' }}>Buy &amp; sell</span>
            <span
              style={{
                display: 'flex',
                background: 'linear-gradient(90deg, #818cf8, #c084fc, #f0abfc)',
                backgroundClip: 'text',
                color: 'transparent',
              }}
            >
              scroll-stopping
            </span>
            <span style={{ display: 'flex' }}>ad creatives.</span>
          </div>
          <div style={{ display: 'flex', fontSize: 28, color: '#a0a0c0', maxWidth: 900 }}>
            Members-only marketplace for premium ads, templates, reels &amp; AI campaigns.
          </div>
        </div>

        {/* Footer row */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginTop: 36,
            fontSize: 22,
            color: '#cbd5e1',
          }}
        >
          <div style={{ display: 'flex', gap: 32 }}>
            <span style={{ display: 'flex' }}>🎬 Reels</span>
            <span style={{ display: 'flex' }}>🖼️ Posters</span>
            <span style={{ display: 'flex' }}>🤖 AI Ads</span>
            <span style={{ display: 'flex' }}>📱 Social</span>
          </div>
          <div style={{ display: 'flex', color: '#a5b4fc', fontWeight: 600 }}>adhive.io</div>
        </div>
      </div>
    ),
    size
  );
}
