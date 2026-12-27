import { Button } from "../../ui";
import "./marketplace.css";

const EMPTY_FILTERS = { type: "", categoryId: "", condition: "", areaId: "" };

export default function FilterPanel({
  filters,
  categories = [],
  areas = [],
  onChange,
  onClear,
}) {
  const update = (key) => (event) => {
    onChange({ ...filters, [key]: event.target.value });
  };

  return (
    <section className="mp-filters" aria-label="Filters">
      <label className="mp-filter-field">
        Type
        <select
          className="mp-select"
          aria-label="Type"
          value={filters.type}
          onChange={update("type")}
        >
          <option value="">All types</option>
          <option value="sale">Sale</option>
          <option value="giveaway">Giveaway</option>
          <option value="exchange">Exchange</option>
        </select>
      </label>

      <label className="mp-filter-field">
        Category
        <select
          className="mp-select"
          aria-label="Category"
          value={filters.categoryId}
          onChange={update("categoryId")}
        >
          <option value="">All categories</option>
          {categories.map((category) => (
            <option key={category.id} value={String(category.id)}>
              {category.name}
            </option>
          ))}
        </select>
      </label>

      <label className="mp-filter-field">
        Condition
        <select
          className="mp-select"
          aria-label="Condition"
          value={filters.condition}
          onChange={update("condition")}
        >
          <option value="">Any condition</option>
          <option value="new">New</option>
          <option value="like_new">Like new</option>
          <option value="good">Good</option>
          <option value="fair">Fair</option>
        </select>
      </label>

      <label className="mp-filter-field">
        Area
        <select
          className="mp-select"
          aria-label="Area"
          value={filters.areaId}
          onChange={update("areaId")}
        >
          <option value="">All areas</option>
          {areas.map((area) => (
            <option key={area.id} value={String(area.id)}>
              {area.name}
            </option>
          ))}
        </select>
      </label>

      <div style={{ display: "flex", alignItems: "flex-end" }}>
        <Button
          type="button"
          variant="secondary"
          size="small"
          onClick={() => (onClear ? onClear() : onChange(EMPTY_FILTERS))}
        >
          Clear filters
        </Button>
      </div>
    </section>
  );
}
