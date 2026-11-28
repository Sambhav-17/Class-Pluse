import type React from "react";
import { useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import {
  ArrowUpRight,
  Globe2,
  Mail,
  MapPin,
  Navigation,
  RotateCcw,
  Phone,
  ZoomIn,
  ZoomOut,
} from "lucide-react";

const phoneNumber = "+917042450115";
const contactEmail = "admissions@bosscoderschool.com";
const officialSite = "https://www.bosscoderacademy.com/school-of-technology";
const directionsUrl =
  "https://www.google.com/maps/dir/?api=1&destination=Bosscoder+School+of+Technology%2C+Sattva+Global+City%2C+Mysore+Road%2C+Bengaluru%2C+560059";

const initialView = { x: 0, y: 0, scale: 1 };

export function CampusGuide() {
  const [view, setView] = useState(initialView);
  const [showPinDetails, setShowPinDetails] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const dragStart = useRef<{ pointerId: number; x: number; y: number; viewX: number; viewY: number } | null>(null);

  const zoom = (amount: number) => {
    setView((current) => ({
      ...current,
      scale: Math.max(1, Math.min(1.8, Number((current.scale + amount).toFixed(2)))),
    }));
  };

  const resetView = () => setView(initialView);

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "mouse" || event.button !== 0) return;
    dragStart.current = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      viewX: view.x,
      viewY: view.y,
    };
    setIsDragging(true);
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (dragStart.current?.pointerId !== event.pointerId) return;
    const { x, y, viewX, viewY } = dragStart.current;
    setView((current) => ({
      ...current,
      x: Math.max(-120, Math.min(120, viewX + event.clientX - x)),
      y: Math.max(-70, Math.min(70, viewY + event.clientY - y)),
    }));
  };

  const endDrag = () => {
    dragStart.current = null;
    setIsDragging(false);
  };

  return (
    <section className="campus-guide" aria-labelledby="campus-guide-title">
      <div className="campus-guide-heading">
        <span className="campus-guide-icon" aria-hidden="true"><MapPin size={17} /></span>
        <div>
          <p className="campus-eyebrow">BOSSCODER SCHOOL OF TECHNOLOGY</p>
          <h2 id="campus-guide-title">Campus guide</h2>
        </div>
        <span className="campus-live-tag"><span /> BENGALURU</span>
      </div>

      <div
        className={`campus-map-frame${isDragging ? " campus-map-frame--dragging" : ""}`}
        role="region"
        aria-label="Interactive illustrative map of the campus area"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <div
          className="campus-map-art"
          style={{
            "--map-x": `${view.x}px`,
            "--map-y": `${view.y}px`,
            "--map-scale": view.scale,
          } as React.CSSProperties}
        >
          <span className="map-park map-park--one" />
          <span className="map-park map-park--two" />
          <span className="map-block map-block--one" />
          <span className="map-block map-block--two" />
          <span className="map-block map-block--three" />
          <span className="map-block map-block--four" />
          <span className="map-route map-route--one" />
          <span className="map-route map-route--two" />
          <span className="map-route map-route--three" />
          <span className="map-road-label map-road-label--one">MYSORE ROAD</span>
          <span className="map-road-label map-road-label--two">GLOBAL CITY</span>
          <span className="map-area-label">Sattva Global City</span>
          <span className="map-area-hint">CAMPUS AREA · APPROXIMATE PIN</span>
          <button
            className={`map-area-pin${showPinDetails ? " map-area-pin--active" : ""}`}
            type="button"
            aria-label="Show approximate campus area details"
            aria-expanded={showPinDetails}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={() => setShowPinDetails((shown) => !shown)}
          >
            <MapPin size={19} aria-hidden="true" />
          </button>
        </div>

        {showPinDetails && (
          <div className="map-pin-popover" role="status">
            <strong>Campus area</strong>
            <span>Sattva Global City · approximate pin</span>
          </div>
        )}

        <div className="map-controls" role="group" aria-label="Map controls">
          <button
            type="button"
            aria-label="Zoom in"
            title="Zoom in"
            onPointerDown={(event) => event.stopPropagation()}
            onClick={() => zoom(0.2)}
            disabled={view.scale >= 1.8}
          >
            <ZoomIn size={16} aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Zoom out"
            title="Zoom out"
            onPointerDown={(event) => event.stopPropagation()}
            onClick={() => zoom(-0.2)}
            disabled={view.scale <= 1}
          >
            <ZoomOut size={16} aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Reset map view"
            title="Reset map view"
            onPointerDown={(event) => event.stopPropagation()}
            onClick={resetView}
            disabled={view.scale === 1 && view.x === 0 && view.y === 0}
          >
            <RotateCcw size={14} aria-hidden="true" />
          </button>
        </div>
        <span className="map-zoom-level" aria-live="polite">
          {Math.round(view.scale * 100)}%
        </span>
      </div>

      <div className="campus-address-row">
        <div className="campus-address">
          <strong>Sattva Global City</strong>
          <span>Mysore Road, RV Vidyaniketan, Rajarajeshwari Nagar</span>
          <span>Bengaluru, Karnataka 560059</span>
        </div>
        <a
          className="campus-directions"
          href={directionsUrl}
          target="_blank"
          rel="noreferrer"
          aria-label="Open campus directions in Google Maps"
        >
          <Navigation size={14} aria-hidden="true" />
          <span>Directions</span>
          <ArrowUpRight size={12} aria-hidden="true" />
        </a>
      </div>

      <div className="campus-contact-list" aria-label="Bosscoder School of Technology contact details">
        <a href={`tel:${phoneNumber}`} aria-label={`Call Bosscoder School of Technology at ${phoneNumber}`}>
          <Phone size={14} aria-hidden="true" />
          <span>{phoneNumber.replace("+91", "+91 ")}</span>
        </a>
        <a href={`mailto:${contactEmail}`} aria-label={`Email ${contactEmail}`}>
          <Mail size={14} aria-hidden="true" />
          <span>{contactEmail}</span>
        </a>
        <a href={officialSite} target="_blank" rel="noreferrer" aria-label="Visit the official Bosscoder School of Technology website">
          <Globe2 size={14} aria-hidden="true" />
          <span>Official website</span>
          <ArrowUpRight size={11} aria-hidden="true" />
        </a>
      </div>

      <p className="campus-map-note">Drag to explore · use the map controls to zoom · pin is approximate.</p>
      <a
        className="campus-source"
        href="https://www.bosscoderacademy.com/bst_home"
        target="_blank"
        rel="noreferrer"
      >
        Contact and campus details from official site <ArrowUpRight size={11} aria-hidden="true" />
      </a>
    </section>
  );
}
