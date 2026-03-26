import React, { createContext, useContext, useReducer } from 'react';

const EditorContext = createContext(null);
const EditorDispatchContext = createContext(null);
const EditorHistoryContext = createContext(null);

export const DEFAULT_DOCUMENT_SIZE = { width: 1190, height: 1000 };

const initialEditorState = {
  // Pixel artboard size — set from the first uploaded layer; unchanged when adding more layers.
  documentSize: DEFAULT_DOCUMENT_SIZE,
  layerStack: [],
  selectedTool: 'select',
  brushSize: 20,
  brushColor: '#000000',
  brushType: 'basic',
  eraserSize: 40,
  healSize: 30,
  blurSize: 28,
  shapeType: 'rectangle',
  shapeStrokeColor: '#000000',
  shapeStrokeWidth: 4,
  shapeFillColor: '#000000',
  shapeFillEnabled: false,
  textFontFamily: 'Inter',
  textFontSize: 14,
  textColor: '#ffffff',
  textContent: 'Double-click to Edit',
  textRtlEnabled: false,
  activeLayerId: null,
};

const HISTORY_LIMIT = 20;
const NON_HISTORY_ACTIONS = new Set([
  'UNDO',
  'REDO',
  'SET_DOCUMENT_SIZE',
  'SET_TOOL',
  'SET_ACTIVE_LAYER',
  'SET_BRUSH_SIZE',
  'SET_BRUSH_COLOR',
  'SET_BRUSH_TYPE',
  'SET_ERASER_SIZE',
  'SET_HEAL_SIZE',
  'SET_BLUR_SIZE',
  'SET_SHAPE_TYPE',
  'SET_SHAPE_STROKE_COLOR',
  'SET_SHAPE_STROKE_WIDTH',
  'SET_SHAPE_FILL_COLOR',
  'SET_SHAPE_FILL_ENABLED',
  'SET_TEXT_FONT_FAMILY',
  'SET_TEXT_FONT_SIZE',
  'SET_TEXT_COLOR',
  'SET_TEXT_CONTENT',
  'SET_TEXT_RTL_ENABLED',
]);

function editorReducer(state, action) {
  switch (action.type) {
    case 'SET_DOCUMENT_SIZE':
      return {
        ...state,
        documentSize: {
          width: Math.max(1, action.payload.width),
          height: Math.max(1, action.payload.height),
        },
      };
    case 'ADD_LAYER': {
      const isFirstLayer = state.layerStack.length === 0;
      const iw = action.payload.intrinsicWidth;
      const ih = action.payload.intrinsicHeight;
      const layerWidth = Math.max(1, action.payload.layer.width ?? iw ?? 1);
      const layerHeight = Math.max(1, action.payload.layer.height ?? ih ?? 1);
      const nextActiveLayerId = action.payload.keepActiveLayerId ?? action.payload.layer.id;
      const nextTool = action.payload.keepCurrentTool ? state.selectedTool : 'select';
      return {
        ...state,
        layerStack: [
          {
            ...action.payload.layer,
            width: layerWidth,
            height: layerHeight,
          },
          ...state.layerStack,
        ],
        activeLayerId: nextActiveLayerId,
        selectedTool: nextTool,
        documentSize:
          isFirstLayer && iw > 0 && ih > 0
            ? { width: Math.max(1, iw), height: Math.max(1, ih) }
            : state.documentSize,
      };
    }
    case 'SET_ACTIVE_LAYER':
      return {
        ...state,
        activeLayerId: action.payload.id,
      };
    case 'UPDATE_OPACITY':
      return {
        ...state,
        layerStack: state.layerStack.map(layer => 
          layer.id === state.activeLayerId 
            ? { ...layer, opacity: action.payload.opacity } 
            : layer
        ),
      };
    case 'TOGGLE_VISIBILITY':
      return {
        ...state,
        layerStack: state.layerStack.map(layer =>
          layer.id === action.payload.id
            ? { ...layer, isVisible: !layer.isVisible }
            : layer
        ),
      };
    case 'DELETE_LAYER': {
      const remainingStack = state.layerStack.filter(layer => layer.id !== action.payload.id);
      return {
        ...state,
        layerStack: remainingStack,
        activeLayerId: state.activeLayerId === action.payload.id 
          ? (remainingStack.length > 0 ? remainingStack[0].id : null) 
          : state.activeLayerId,
      };
    }
    case 'REPLACE_LAYER_IMAGE':
      return {
        ...state,
        layerStack: state.layerStack.map(layer =>
          layer.id === action.payload.id
            ? { ...layer, imageData: action.payload.imageData }
            : layer
        ),
      };
    case 'SET_TOOL':
      return {
        ...state,
        selectedTool: action.payload.tool,
      };
    case 'SET_BRUSH_SIZE':
      return { ...state, brushSize: action.payload.size };
    case 'SET_BRUSH_COLOR':
      return { ...state, brushColor: action.payload.color };
    case 'SET_BRUSH_TYPE':
      return { ...state, brushType: action.payload.type };
    case 'SET_ERASER_SIZE':
      return { ...state, eraserSize: action.payload.size };
    case 'SET_HEAL_SIZE':
      return { ...state, healSize: action.payload.size };
    case 'SET_BLUR_SIZE':
      return { ...state, blurSize: Math.max(1, action.payload.size) };
    case 'SET_SHAPE_TYPE':
      return { ...state, shapeType: action.payload.shapeType };
    case 'SET_SHAPE_STROKE_COLOR':
      return { ...state, shapeStrokeColor: action.payload.color };
    case 'SET_SHAPE_STROKE_WIDTH':
      return { ...state, shapeStrokeWidth: action.payload.width };
    case 'SET_SHAPE_FILL_COLOR':
      return { ...state, shapeFillColor: action.payload.color };
    case 'SET_SHAPE_FILL_ENABLED':
      return { ...state, shapeFillEnabled: action.payload.enabled };
    case 'SET_TEXT_FONT_FAMILY':
      return { ...state, textFontFamily: action.payload.fontFamily };
    case 'SET_TEXT_FONT_SIZE':
      return { ...state, textFontSize: Math.max(1, action.payload.size) };
    case 'SET_TEXT_COLOR':
      return { ...state, textColor: action.payload.color };
    case 'SET_TEXT_CONTENT':
      return { ...state, textContent: action.payload.content };
    case 'SET_TEXT_RTL_ENABLED':
      return { ...state, textRtlEnabled: !!action.payload.enabled };
    case 'UPDATE_POSITION':
      return {
        ...state,
        layerStack: state.layerStack.map(layer => 
          layer.id === action.payload.id 
            ? { ...layer, x: action.payload.x, y: action.payload.y } 
            : layer
        ),
      };
    case 'UPDATE_LAYER_BOUNDS':
      return {
        ...state,
        layerStack: state.layerStack.map((layer) =>
          layer.id === action.payload.id
            ? {
                ...layer,
                x: action.payload.x,
                y: action.payload.y,
                width: Math.max(1, action.payload.width),
                height: Math.max(1, action.payload.height),
              }
            : layer
        ),
      };
    case 'UPDATE_TEXT_LAYER':
      return {
        ...state,
        layerStack: state.layerStack.map((layer) =>
          layer.id === action.payload.id
            ? {
                ...layer,
                ...action.payload.patch,
              }
            : layer
        ),
      };
    case 'SET_LAYER_FILTER':
      return {
        ...state,
        layerStack: state.layerStack.map((layer) =>
          layer.id === action.payload.id
            ? {
                ...layer,
                filterPreset: action.payload.filterPreset,
              }
            : layer
        ),
      };
    case 'SET_LAYER_BLEND_MODE':
      return {
        ...state,
        layerStack: state.layerStack.map((layer) =>
          layer.id === action.payload.id
            ? {
                ...layer,
                blendMode: action.payload.blendMode || 'Normal',
              }
            : layer
        ),
      };
    case 'SET_LAYER_GAUSSIAN_BLUR':
      return {
        ...state,
        layerStack: state.layerStack.map((layer) =>
          layer.id === action.payload.id
            ? {
                ...layer,
                gaussianBlurPx: Math.max(0, Math.min(20, Number(action.payload.value) || 0)),
              }
            : layer
        ),
      };
    case 'SET_LAYER_ADJUSTMENTS':
      return {
        ...state,
        layerStack: state.layerStack.map((layer) =>
          layer.id === action.payload.id
            ? {
                ...layer,
                adjustments: {
                  ...(layer.adjustments || {}),
                  ...(action.payload.adjustments || {}),
                },
              }
            : layer
        ),
      };
    case 'RESET_LAYER_ADJUSTMENTS':
      return {
        ...state,
        layerStack: state.layerStack.map((layer) =>
          layer.id === action.payload.id
            ? {
                ...layer,
                adjustments: action.payload.defaults || {},
              }
            : layer
        ),
      };
    case 'REORDER_LAYER': {
      const { id, direction } = action.payload; 
      const index = state.layerStack.findIndex(l => l.id === id);
      if (index < 0) return state;
      const newStack = [...state.layerStack];
      if (direction === -1 && index > 0) {
        [newStack[index - 1], newStack[index]] = [newStack[index], newStack[index - 1]];
      } else if (direction === 1 && index < newStack.length - 1) {
        [newStack[index + 1], newStack[index]] = [newStack[index], newStack[index + 1]];
      }
      return { ...state, layerStack: newStack };
    }
    case 'RESET_PROJECT':
      return {
        ...initialEditorState,
      };
    default:
      return state;
  }
}

const initialHistoryState = {
  past: [],
  present: initialEditorState,
  future: [],
};

const sanitizeEditorState = (rawState) => {
  const fallback = initialEditorState;
  if (!rawState || typeof rawState !== 'object') return fallback;
  const layerStack = Array.isArray(rawState.layerStack)
    ? rawState.layerStack.map((layer, index) => ({
        id: layer.id || `layer-${Date.now()}-${index}`,
        name: layer.name || `Layer ${index + 1}`,
        opacity: typeof layer.opacity === 'number' ? layer.opacity : 100,
        isVisible: layer.isVisible !== false,
        blendMode: layer.blendMode || 'Normal',
        type: layer.type || 'image',
        x: typeof layer.x === 'number' ? layer.x : 0,
        y: typeof layer.y === 'number' ? layer.y : 0,
        width: Math.max(1, typeof layer.width === 'number' ? layer.width : 1),
        height: Math.max(1, typeof layer.height === 'number' ? layer.height : 1),
        imageData: layer.imageData,
        gaussianBlurPx: typeof layer.gaussianBlurPx === 'number' ? layer.gaussianBlurPx : 0,
        adjustments: layer.adjustments || {},
        text: layer.text,
        fontFamily: layer.fontFamily,
        fontSize: layer.fontSize,
        textColor: layer.textColor,
        textDirection: layer.textDirection || 'ltr',
        textAlign: layer.textAlign || 'left',
        baseWidth: layer.baseWidth,
        baseHeight: layer.baseHeight,
        filterPreset: layer.filterPreset || 'none',
      }))
    : [];
  const activeLayerExists = layerStack.some((layer) => layer.id === rawState.activeLayerId);
  return {
    ...fallback,
    ...rawState,
    documentSize: {
      width: Math.max(1, rawState.documentSize?.width || fallback.documentSize.width),
      height: Math.max(1, rawState.documentSize?.height || fallback.documentSize.height),
    },
    layerStack,
    activeLayerId: activeLayerExists ? rawState.activeLayerId : layerStack[0]?.id || null,
  };
};

const sanitizeHistoryState = (rawHistory) => {
  if (!rawHistory || typeof rawHistory !== 'object') return initialHistoryState;
  const present = sanitizeEditorState(rawHistory.present);
  const past = Array.isArray(rawHistory.past)
    ? rawHistory.past.slice(-HISTORY_LIMIT).map((state) => sanitizeEditorState(state))
    : [];
  const future = Array.isArray(rawHistory.future)
    ? rawHistory.future.slice(0, HISTORY_LIMIT).map((state) => sanitizeEditorState(state))
    : [];
  return { past, present, future };
};

function historyReducer(historyState, action) {
  if (action.type === 'NEW_PROJECT') {
    return initialHistoryState;
  }

  if (action.type === 'LOAD_PROJECT_STATE') {
    return sanitizeHistoryState(action.payload);
  }

  if (action.type === 'UNDO') {
    if (historyState.past.length === 0) return historyState;
    const previous = historyState.past[historyState.past.length - 1];
    const nextPast = historyState.past.slice(0, -1);
    return {
      past: nextPast,
      present: previous,
      future: [historyState.present, ...historyState.future].slice(0, HISTORY_LIMIT),
    };
  }

  if (action.type === 'REDO') {
    if (historyState.future.length === 0) return historyState;
    const [next, ...restFuture] = historyState.future;
    return {
      past: [...historyState.past, historyState.present].slice(-HISTORY_LIMIT),
      present: next,
      future: restFuture,
    };
  }

  const nextPresent = editorReducer(historyState.present, action);
  if (nextPresent === historyState.present) {
    return historyState;
  }

  if (action.meta?.skipHistory || NON_HISTORY_ACTIONS.has(action.type)) {
    return {
      ...historyState,
      present: nextPresent,
    };
  }

  return {
    past: [...historyState.past, historyState.present].slice(-HISTORY_LIMIT),
    present: nextPresent,
    future: [],
  };
}

export function EditorProvider({ children }) {
  const [historyState, dispatch] = useReducer(historyReducer, initialHistoryState);
  const historyMeta = {
    canUndo: historyState.past.length > 0,
    canRedo: historyState.future.length > 0,
    undoDepth: historyState.past.length,
    redoDepth: historyState.future.length,
    snapshot: historyState,
  };
  return (
    <EditorContext.Provider value={historyState.present}>
      <EditorHistoryContext.Provider value={historyMeta}>
        <EditorDispatchContext.Provider value={dispatch}>
          {children}
        </EditorDispatchContext.Provider>
      </EditorHistoryContext.Provider>
    </EditorContext.Provider>
  );
}

export function useEditorState() {
  const context = useContext(EditorContext);
  if (context === null) {
    throw new Error('useEditorState must be used within an EditorProvider');
  }
  return context;
}

export function useEditorDispatch() {
  const context = useContext(EditorDispatchContext);
  if (context === null) {
    throw new Error('useEditorDispatch must be used within an EditorProvider');
  }
  return context;
}

export function useEditorHistory() {
  const context = useContext(EditorHistoryContext);
  if (context === null) {
    throw new Error('useEditorHistory must be used within an EditorProvider');
  }
  return context;
}
