window.bodyRightFallback = `
<aside class="support-panel" aria-label="補助入力欄">
  <div class="section-heading">
    <h2>補助</h2>
    <label class="toggle">
      <input id="priority" type="checkbox" checked />
      <span>優先</span>
    </label>
  </div>
  <label>
    <span>在庫状況</span>
    <select id="stockStatus">
      <option>余裕あり</option>
      <option selected>要確認</option>
      <option>不足</option>
    </select>
  </label>
  <label>
    <span>設備</span>
    <select id="machine">
      <option>MC-01</option>
      <option selected>MC-02</option>
      <option>MC-03</option>
    </select>
  </label>
  <label>
    <span>進捗率</span>
    <input id="progress" type="range" min="0" max="100" value="80" />
  </label>
  <label>
    <span>注意事項</span>
    <textarea id="note" rows="5">検査治具の入替予定あり。第2便の部材到着後に数量を再確認。</textarea>
  </label>
</aside>
`;
