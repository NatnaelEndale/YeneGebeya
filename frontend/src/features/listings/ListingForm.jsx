import { useState } from "react";
import { Button, FormField, Modal } from "../../ui";
import {
  createListing,
  deleteListingImage,
  updateListing,
  uploadListingImage,
} from "./api";
import "./listings.css";

// Shared create/edit listing form + 1..5 image uploader (L5, FR-LM-01..05).
export default function ListingForm({
  open,
  initialListing = null,
  areas = [],
  categories = [],
  onClose,
  onSaved,
  api = { createListing, updateListing, uploadListingImage, deleteListingImage },
}) {
  const isEdit = Boolean(initialListing);
  const initialAreaId =
    areas.find((a) => a.name === initialListing?.area)?.id ?? areas[0]?.id ?? "";
  const initialCatId =
    categories.find((c) => c.name === initialListing?.category)?.id ??
    categories[0]?.id ??
    "";

  const [title, setTitle] = useState(initialListing?.title ?? "");
  const [description, setDescription] = useState(initialListing?.description ?? "");
  const [type, setType] = useState(initialListing?.type ?? "sale");
  const [condition, setCondition] = useState(initialListing?.condition ?? "good");
  const [price, setPrice] = useState(initialListing?.price ?? "");
  const [wanted, setWanted] = useState(initialListing?.wanted_description ?? "");
  const [areaId, setAreaId] = useState(String(initialAreaId));
  const [categoryId, setCategoryId] = useState(String(initialCatId));
  const [existingImages, setExistingImages] = useState(initialListing?.images ?? []);
  const [pendingFiles, setPendingFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const maxNew = Math.max(0, 5 - existingImages.length);

  function handleFilePick(event) {
    const picked = Array.from(event.target.files ?? []);
    if (existingImages.length + pendingFiles.length + picked.length > 5) {
      setError("You can attach at most 5 images per listing.");
      return;
    }
    setError("");
    setPendingFiles((curr) => [...curr, ...picked]);
  }

  async function handleRemoveExisting(imageId) {
    if (!initialListing) return;
    setError("");
    try {
      await api.deleteListingImage(initialListing.id, imageId);
      setExistingImages((curr) => curr.filter((img) => img.id !== imageId));
    } catch (err) {
      setError(err.message || "Could not remove image.");
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const resolvedArea = Number(areaId || areas[0]?.id || 1);
      const resolvedCat = Number(categoryId || categories[0]?.id || 1);
      let saved;
      if (isEdit) {
        saved = await api.updateListing(initialListing.id, {
          title,
          description,
          condition,
          area_id: resolvedArea,
          category_id: resolvedCat,
          price: type === "sale" ? price : null,
          wanted_description: type === "exchange" ? wanted : null,
        });
      } else {
        saved = await api.createListing({
          title,
          description,
          type,
          condition,
          area_id: resolvedArea,
          category_id: resolvedCat,
          price: type === "sale" ? price : null,
          wanted_description: type === "exchange" ? wanted : null,
        });
      }

      for (const file of pendingFiles) {
        await api.uploadListingImage(saved.id, file);
      }

      onSaved?.(saved);
      onClose?.();
    } catch (err) {
      setError(err.message || "Could not save listing.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open={open}
      title={isEdit ? "Edit listing" : "Post an item"}
      onClose={onClose}
    >
      <form className="lm-form" onSubmit={handleSubmit}>
        <FormField
          label="Title"
          name="lm-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
        />
        <FormField
          label="Description"
          name="lm-description"
          type="textarea"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          required
        />

        <div className="lm-row-2">
          <label className="lm-select-label">
            Type
            <select
              className="lm-select"
              aria-label="Type"
              value={type}
              disabled={isEdit}
              onChange={(e) => setType(e.target.value)}
            >
              <option value="sale">Sale</option>
              <option value="giveaway">Giveaway</option>
              <option value="exchange">Exchange</option>
            </select>
          </label>
          <label className="lm-select-label">
            Condition
            <select
              className="lm-select"
              aria-label="Condition"
              value={condition}
              onChange={(e) => setCondition(e.target.value)}
            >
              <option value="new">New</option>
              <option value="like_new">Like new</option>
              <option value="good">Good</option>
              <option value="fair">Fair</option>
            </select>
          </label>
        </div>

        <div className="lm-row-2">
          <label className="lm-select-label">
            Area
            <select
              className="lm-select"
              aria-label="Area"
              value={areaId || String(areas[0]?.id ?? "")}
              onChange={(e) => setAreaId(e.target.value)}
            >
              {areas.map((area) => (
                <option key={area.id} value={String(area.id)}>
                  {area.name}
                </option>
              ))}
            </select>
          </label>
          <label className="lm-select-label">
            Category
            <select
              className="lm-select"
              aria-label="Category"
              value={categoryId || String(categories[0]?.id ?? "")}
              onChange={(e) => setCategoryId(e.target.value)}
            >
              {categories.map((cat) => (
                <option key={cat.id} value={String(cat.id)}>
                  {cat.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        {type === "sale" && (
          <FormField
            label="Price (ETB)"
            name="lm-price"
            type="number"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            required
          />
        )}

        {type === "exchange" && (
          <FormField
            label="What you want in exchange"
            name="lm-wanted"
            type="textarea"
            value={wanted}
            onChange={(e) => setWanted(e.target.value)}
            required
          />
        )}

        <div className="lm-form">
          <label className="lm-select-label">
            Photos ({existingImages.length + pendingFiles.length}/5)
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              disabled={maxNew === 0}
              onChange={handleFilePick}
            />
          </label>
          {(existingImages.length > 0 || pendingFiles.length > 0) && (
            <div className="lm-thumbs">
              {existingImages.map((img) => (
                <div key={img.id} className="lm-thumb-box">
                  <img className="lm-thumb-img" src={img.thumb_url} alt="" />
                  <Button
                    size="small"
                    variant="secondary"
                    onClick={() => handleRemoveExisting(img.id)}
                  >
                    Remove
                  </Button>
                </div>
              ))}
              {pendingFiles.map((file, idx) => (
                <div key={`${file.name}-${idx}`} className="lm-thumb-box">
                  <span className="lm-muted">{file.name}</span>
                  <Button
                    size="small"
                    variant="secondary"
                    onClick={() =>
                      setPendingFiles((curr) => curr.filter((_, i) => i !== idx))
                    }
                  >
                    Remove
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>

        {error && (
          <p role="alert" className="lm-error">
            {error}
          </p>
        )}

        <div className="lm-actions">
          <Button type="submit" loading={busy}>
            {isEdit ? "Save changes" : "Publish listing"}
          </Button>
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
        </div>
      </form>
    </Modal>
  );
}
