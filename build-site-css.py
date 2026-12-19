from pathlib import Path
import re
files=['styles.css?v=glyph-archive1', 'big-screen.css?v=blocktelephone20261123', 'hex-showcase.css', 'night-page.css', 'house-promos.css?v=freepages2', 'element-integration.css', 'station-host.css?v=station-1', 'picture-games.css?v=pictures-release1', 'wilds-host.css?v=wilds-playtest1', 'wilds-showcase.css?v=wilds-playtest1', 'pocket-share.css?v=challenge1', 'game-invite.css?v=spot-flow1', 'brand.css?v=pp-logo1', 'frequency-showcase.css?v=frequency1', 'blackout-showcase.css?v=2', 'aether-card.css?v=1', 'election-day.css?v=20261103', 'families-shell.css?v=20261122', 'cobalt-theme.css?v=release-badges1', 'cobalt-home.css?v=rainbow-hero1']
root=Path(__file__).resolve().parent
chunks=[]
for url in files:
 text=(root/url.split('?')[0]).read_text(encoding='utf-8')
 text=re.sub(r'@import\s+url\([^)]*\)\s*;','',text)
 chunks.append('/* '+url+' */\n'+text)
(root/'site-bundle.css').write_text('\n'.join(chunks),encoding='utf-8')
