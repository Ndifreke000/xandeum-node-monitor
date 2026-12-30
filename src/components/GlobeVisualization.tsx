import { lazy, Suspense, useEffect, useState, useRef } from 'react';
import type { PNode } from '@/types/pnode';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Monitor, Smartphone, Zap } from 'lucide-react';
import {
    ComposableMap,
    Geographies,
    Geography,
    Marker
} from "react-simple-maps";

// three.js is large, so it loads only when the globe is shown
const Globe = lazy(() => import('react-globe.gl'));

function hasWebGL() {
    try {
        const canvas = document.createElement('canvas');
        return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
    } catch {
        return false;
    }
}

// Addresses come from strangers' machines, so they must not be read as HTML
const escapeHtml = (text = '') => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const COLORS = { online: '#10b981', unstable: '#f59e0b', offline: '#ef4444' };

const geoUrl = "https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json";

interface GlobeVisualizationProps {
    nodes: PNode[];
}

const GlobeVisualization = ({ nodes }: GlobeVisualizationProps) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const globeEl = useRef<any>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
    const [geolocatedNodes, setGeolocatedNodes] = useState<PNode[]>([]);
    const [isLowPerformance, setIsLowPerformance] = useState(() => !hasWebGL());
    const [canUse3D] = useState(hasWebGL);

    useEffect(() => {
        const updateDimensions = () => {
            if (containerRef.current) {
                setDimensions({
                    width: containerRef.current.offsetWidth,
                    height: containerRef.current.offsetHeight
                });
            }
        };

        updateDimensions();
        window.addEventListener('resize', updateDimensions);

        return () => window.removeEventListener('resize', updateDimensions);
    }, []);

    useEffect(() => {
        // Filter nodes with valid geo data
        const validNodes = nodes.filter(n => n.geo && n.geo.lat !== 0 && n.geo.lon !== 0);
        setGeolocatedNodes(validNodes);
    }, [nodes]);

    return (
        <Card ref={containerRef} className="h-[300px] md:h-[500px] w-full overflow-hidden bg-[#00050a] border-white/10 relative group">
            <div className="absolute top-3 md:top-4 left-3 md:left-4 z-10 pointer-events-none">
                <h2 className="text-base md:text-xl font-black tracking-tighter text-white flex items-center gap-1.5 md:gap-2">
                    <Zap className="h-4 w-4 md:h-5 md:w-5 text-blue-500" />
                    <span className="hidden sm:inline">NETWORK MAP</span>
                    <span className="sm:hidden">NETWORK MAP</span>
                </h2>
                <p className="text-[9px] md:text-[10px] font-bold uppercase tracking-wider md:tracking-widest text-gray-400">
                    {geolocatedNodes.length} of {nodes.length} nodes located
                </p>
            </div>

            <div className="absolute top-3 md:top-4 right-3 md:right-4 z-10 flex gap-1.5 md:gap-2">
                <Button
                    variant="outline"
                    size="sm"
                    className={`h-7 md:h-8 px-1.5 md:px-2 text-[9px] md:text-[10px] gap-1 md:gap-1.5 backdrop-blur-md border-white/10 ${!isLowPerformance ? 'bg-blue-500/20 text-blue-400 border-blue-500/30' : 'bg-black/40 text-gray-400'}`}
                    disabled={!canUse3D}
                    onClick={() => setIsLowPerformance(false)}
                >
                    <Monitor className="h-3 w-3" /> 
                    <span className="hidden sm:inline">3D GLOBE</span>
                    <span className="sm:hidden">3D</span>
                </Button>
                <Button
                    variant="outline"
                    size="sm"
                    className={`h-7 md:h-8 px-1.5 md:px-2 text-[9px] md:text-[10px] gap-1 md:gap-1.5 backdrop-blur-md border-white/10 ${isLowPerformance ? 'bg-blue-500/20 text-blue-400 border-blue-500/30' : 'bg-black/40 text-gray-400'}`}
                    onClick={() => setIsLowPerformance(true)}
                >
                    <Smartphone className="h-3 w-3" /> 
                    <span className="hidden sm:inline">2D MAP</span>
                    <span className="sm:hidden">2D</span>
                </Button>
            </div>

            {dimensions.width > 0 && (
                !isLowPerformance ? (
                    <Suspense fallback={null}><Globe
                        ref={globeEl}
                        width={dimensions.width}
                        height={dimensions.height}
                        globeImageUrl="https://unpkg.com/three-globe@2.45.0/example/img/earth-night.jpg"
                        backgroundImageUrl="https://unpkg.com/three-globe@2.45.0/example/img/night-sky.png"

                        onGlobeReady={() => {
                            const controls = globeEl.current?.controls();
                            if (!controls) return;
                            controls.autoRotate = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
                            controls.autoRotateSpeed = 0.5;
                        }}

                        pointsData={geolocatedNodes}
                        pointLat={(d: object) => (d as PNode).geo?.lat || 0}
                        pointLng={(d: object) => (d as PNode).geo?.lon || 0}
                        pointColor={(d: object) => COLORS[(d as PNode).status]}
                        pointAltitude={0.01}
                        pointRadius={0.4}
                        pointsMerge={false}

                        pointLabel={(d: object) => `
                            <div style="background: rgba(0,0,0,0.8); padding: 8px; border-radius: 4px; color: white; font-family: sans-serif; border: 1px solid rgba(255,255,255,0.1); backdrop-filter: blur(4px);">
                                <b style="color: #10b981;">${escapeHtml((d as PNode).ip)}</b><br/>
                                <span style="font-size: 10px; color: #94a3b8;">${escapeHtml((d as PNode).geo?.city)}, ${escapeHtml((d as PNode).geo?.country)}</span><br/>
                                <span style="font-size: 10px; color: #94a3b8;">Status: ${(d as PNode).status}</span>
                            </div>
                        `}
                    /></Suspense>
                ) : (
                    <div className="w-full h-full flex items-center justify-center bg-[#00050a]">
                        <ComposableMap
                            // Fit the whole world in the box, on a phone too
                            projectionConfig={{ scale: Math.min(dimensions.width / 5.6, dimensions.height / 2.7) }}
                            width={dimensions.width}
                            height={dimensions.height}
                        >
                            <Geographies geography={geoUrl}>
                                {({ geographies }) =>
                                    geographies.map((geo) => (
                                        <Geography
                                            key={geo.rsmKey}
                                            geography={geo}
                                            fill="#111827"
                                            stroke="#1f2937"
                                            strokeWidth={0.5}
                                        />
                                    ))
                                }
                            </Geographies>
                            {geolocatedNodes.map((node, i) => (
                                <Marker key={i} coordinates={[node.geo!.lon, node.geo!.lat]}>
                                    <circle
                                        r={3}
                                        fill={COLORS[node.status]}
                                    />
                                </Marker>
                            ))}
                        </ComposableMap>
                    </div>
                )
            )}
        </Card>
    );
};

export default GlobeVisualization;
