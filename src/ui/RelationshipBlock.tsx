import * as React from "react";
import { useState, useEffect } from "react";
import { Notice, requestUrl } from "obsidian";
import { PayloadApp } from "../settings";

interface RelationshipBlockProps {
  source: string;
  onUpdate: (newData: any) => void;
  readOnly: boolean;
  payloadApp?: PayloadApp;
}

interface FetchedData {
  title?: string;
  summary?: string;
}

export const RelationshipBlock: React.FC<RelationshipBlockProps> = ({ source, onUpdate, readOnly, payloadApp }) => {
  const [data, setData] = useState<any>(null);
  const [tempData, setTempData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [fetchedData, setFetchedData] = useState<FetchedData | null>(null);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    try {
      const parsed = JSON.parse(source);
      setData(parsed);
      setTempData(parsed);
      setError(null);
    } catch (e) {
      setError("Invalid JSON");
    }
  }, [source]);

  useEffect(() => {
    // Only fetch if we have necessary data
    if (!data || !data.value || !data.relationTo || !payloadApp) {
      setFetchedData(null);
      setFetchError(null);
      return;
    }

    let isMounted = true;

    const fetchData = async () => {
      setLoading(true);
      setFetchError(null);
      try {
        const url = `${payloadApp.url}/api/${data.relationTo}/${data.value}?depth=0&select[title]=true&select[summary]=true`;
        const response = await requestUrl({
          url: url,
          headers: {
            Authorization: `users API-Key ${payloadApp.apiKey}`,
          },
        });

        if (isMounted) {
          if (response.status === 200) {
            setFetchedData(response.json);
          } else {
            setFetchError(`Error ${response.status}`);
          }
        }
      } catch (e) {
        if (isMounted) {
          console.error(e);
          setFetchError("获取不到文章");
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchData();

    return () => {
      isMounted = false;
    };
  }, [data?.value, data?.relationTo, payloadApp]);

  const handleChange = (field: string, value: string) => {
    if (readOnly) return;
    setTempData((prev: any) => ({ ...prev, [field]: value }));
  };

  const handleBlur = (field: string) => {
    if (readOnly || !tempData) return;

    let value = tempData[field];
    let finalValue: any = value;

    if (field === "value") {
      // Ensure value is treated as string for regex check
      const strValue = String(value);
      if (/^\d+$/.test(strValue)) {
        finalValue = parseInt(strValue, 10);
      }
    }

    const newData = { ...data, ...tempData, [field]: finalValue };

    // Check if effective change
    if (JSON.stringify(newData) !== JSON.stringify(data)) {
      setData(newData);
      onUpdate(newData);
    }
  };

  if (error) {
    return <div className="payload-block-error">{error}</div>;
  }

  if (!data) {
    return <div>Loading...</div>;
  }

  return (
    <div className="payload-content-block">
      <div className="__title">
        <label>Payload</label>
        <span>Relationship</span>
      </div>

      <div className="__container">
        {/* Edit Fields */}
        <div className="__fields-row">
          <div className="__field-group">
            <label className="__label">Value (ID)</label>
            <input type="text" value={tempData?.value || ""} onChange={(e) => handleChange("value", e.target.value)} onBlur={() => handleBlur("value")} disabled={readOnly} />
          </div>
          <div className="__field-group">
            <label className="__label">Relation To</label>
            <input
              type="text"
              value={tempData?.relationTo || ""}
              onChange={(e) => handleChange("relationTo", e.target.value)}
              onBlur={() => handleBlur("relationTo")}
              disabled={readOnly}
            />
          </div>
        </div>

        {/* Preview Area */}
        <div className="__preview">
          {loading && <div className="__preview-loading">Loading...</div>}

          {!loading && fetchError && <div className="__preview-error">{fetchError}</div>}

          {!loading && !fetchError && fetchedData && (
            <div>
              <div className="__preview-title">{fetchedData.title || "No Title"}</div>
              <div className="__preview-summary">{fetchedData.summary || "No Summary"}</div>
            </div>
          )}

          {!loading && !fetchError && !fetchedData && (
            <div className="__preview-empty">{payloadApp ? "Enter Value and Relation to fetch data." : "App context not found. Ensure file is in an app folder."}</div>
          )}
        </div>
      </div>
    </div>
  );
};
