function updateExportUI() {
    Elements.useMISSelect.parentElement.hidden = true;
    Elements.pngScaleInput.parentElement.hidden = true;
    switch (Elements.fileTypeSelect.value) {
        case "txt":
            break;
        case "svg":
            Elements.useMISSelect.parentElement.hidden = false;
            if (!Globals.misDisplayed) {
                Elements.useMISSelect.value = "none";
                Elements.useMISSelect.disabled = true;
            } else {
                Elements.useMISSelect.disabled = false;
            }
            break;
        case "png":
            Elements.useMISSelect.parentElement.hidden = false;
            if (!Globals.misDisplayed) {
                Elements.useMISSelect.value = "none";
                Elements.useMISSelect.disabled = true;
            } else {
                Elements.useMISSelect.disabled = false;
            }
            Elements.pngScaleInput.parentElement.hidden = false;
            break;
        default:
            break;
    }
}

function beginExport() {
    switch (Elements.fileTypeSelect.value) {
        case "txt":
            saveFile();
            break;
        case "svg":
            exportImageSVG();
            break;
        case "png":
            exportImagePNG();
            break;
        default:
            break;
    }
    Elements.exportDialog.close();
}

function saveFile() {
    let output = Globals.atomList.map((a) => {
        let [name, namespace] = a.atomType.split("__");
        return `${namespace}:${name} ${a.pos.q} ${a.pos.r}`;
    }).join("\n")
        + "\n~~~~~\n"
        + Globals.bondList.map((b) => `${b.bondType} ${b.start.q} ${b.start.r} ${b.end.q} ${b.end.r}`).join("\n");
    Elements.saveLink.href = "data:text/plain;charset=utf-8," + encodeURIComponent(output);
    Elements.saveLink.click();
}

function loadFile() {
    let file = Elements.fileInput.files[0];
    if (!file) {
        return;
    }
    file.text().then((t) => {
        let atomsEnd = t.indexOf("~");
        let atomString = t;
        let bondString = "";
        if (atomsEnd != -1) {
            atomString = t.substring(0, atomsEnd);
            let bondsStart = t.indexOf("\n", atomsEnd);
            if (bondsStart != -1) {
                bondString = t.substring(bondsStart + 1);
            }
        }
        atomString = atomString.trim();
        bondString = bondString.trim();

        let atoms = atomString.split("\n")
            .map((s) => {
                let [v, q, r] = s.split(" ");
                let [ns, an] = v.split(":");
                return {
                    namespace: ns,
                    atomType: an,
                    pos: new HexIndex(BigInt(q), BigInt(r))
                };
            });
        let bonds = bondString.split("\n").map((s) => {
            let [bt, q1, r1, q2, r2] = s.split(" ");
            return {
                bondType: bt,
                start: new HexIndex(BigInt(q1), BigInt(r1)),
                end: new HexIndex(BigInt(q2), BigInt(r2))
            };
        });

        setState(atoms, bonds);
        atomInputUpdate();
        bondInputUpdate();
    });
}

function exportImageSVG() {
    if ((Elements.atomError.hasError || Elements.bondError.hasError) && !(Elements.atomError.soft || Elements.bondError.soft)) {
        return;
    }
    let misOutputWidth = 0;
    if (Globals.misDisplayed) {
        let misTransform = Elements.misOutput.getAttribute("transform");
        Elements.misOutput.removeAttribute("transform");
        let bounds = Elements.misOutput.getBoundingClientRect();
        misOutputWidth = bounds.width;
        Elements.misOutput.setAttribute("transform", misTransform);
    }


    let svgFrag = "<svg xmlns=\"http://www.w3.org/2000/svg\" "
    let { xMin, yMin, xMax, yMax } = getAtomBoundingBox(true);
    const marginX = 2;
    const marginY = 10;
    const paddingBottom = 4;
    if (Elements.useMISSelect.value == "above") {
        [xMin, xMax] = [Math.min(xMin, (xMin + xMax - misOutputWidth) / 2 - marginX), Math.max(xMax, (xMin + xMax + misOutputWidth) / 2 + marginX)];
        yMin -= 30 + marginY;
    } else if (Elements.useMISSelect.value == "below") {
        [xMin, xMax] = [Math.min(xMin, (xMin + xMax - misOutputWidth) / 2 - marginX), Math.max(xMax, (xMin + xMax + misOutputWidth) / 2 + marginX)];
        yMax += 30 + marginY;
    }
    svgFrag += `viewBox="${xMin} ${yMin} ${xMax - xMin} ${yMax - yMin}" >\n<defs>`
    let atomsUsed = new Set();
    for (let atom of Globals.atomList) {
        atomsUsed.add(atom.atomType);
    }
    let bondsUsed = new Set();
    for (let bond of Globals.bondList) {
        bondsUsed.add(bond.bondType);
    }

    for (let atomType of atomsUsed) {
        svgFrag += "\n" + Elements.atomCollage.querySelector(`:scope #OMA_A_${atomType}`).outerHTML.replaceAll(/\n\s*/g, "\n");
    }
    for (let bondType of bondsUsed) {
        svgFrag += "\n" + Elements.bondCollage.querySelector(`:scope #${bondType}_bond`).outerHTML.replaceAll(/\n\s*/g, "\n");;
    }
    if (Elements.useMISSelect.value != "none") {
        let drawnSymbols = document.getElementById("atomSymbols")
        for (let atomType of atomsUsed) {
            if (atomType == "repeat__opus_magnum") {
                continue;
            }
            svgFrag += "\n" + drawnSymbols.querySelector(`:scope #OMA_S_${atomType}`).outerHTML.replaceAll(/\n\s*/g, "\n");
        }
        let drawnBonds = document.getElementById("drawnBonds")
        for (let bondType of bondsUsed) {
            if (bondType == "normal") {
                continue;
            }
            svgFrag += "\n" + drawnBonds.querySelector(`:scope #${bondType}_bond_drawn`).outerHTML.replaceAll(/\n\s*/g, "\n");;
        }
    }
    svgFrag += "\n</defs>";
    if (Elements.useMISSelect.value != "none") {
        svgFrag += "\n<style>text {font-family:serif; font-size:20px;}</style>";
    }
    if (Globals.ghosts) {
        svgFrag += "\n<circle r=\"40\" fill=\"none\" stroke=\"#ddd\" stroke-width=\"3\" />"
        let [x, y] = Globals.repeatOffset.toXY();
        svgFrag += `\n<circle cx=\"${x}\" cy=\"${y}\" r=\"40\" fill=\"none\" stroke=\"#ddd\" stroke-width=\"3\" />`

    }
    for (let i = 0; i < Globals.atomList.length; i++) {
        if (Globals.ghosts && i == Globals.repeatAtomIndex) {
            continue;
        }
        let atom = Globals.atomList[i];
        let [x, y] = atom.pos.toXY();
        x -= 30;
        y -= 30;
        svgFrag += `\n<use href="#OMA_A_${atom.atomType}" transform="translate(${x}, ${y})" />`
    }
    if (Globals.ghosts) {
        for (let hex of getRepeatAtomPositions()) {
            let [x, y] = hex.toXY();
            x -= 30;
            y -= 30;
            svgFrag += `\n<use href="#OMA_A_repeat__opus_magnum" transform="translate(${x}, ${y})" />`
        }
    }

    for (let bond of Globals.bondList) {
        let [x1, y1] = bond.start.toXY();
        let [x2, y2] = bond.end.toXY();

        let angle = 180 * (Math.atan2(y2 - y1, x2 - x1) / Math.PI);
        svgFrag += `\n<use href="#${bond.bondType}_bond" transform="translate(${(x1 + x2) / 2}, ${(y1 + y2) / 2}) rotate(${angle}) translate(-12, -5)" />`;
    }
    if (Elements.useMISSelect.value == "above") {
        svgFrag += `\n<g transform=\"translate(${(xMin + xMax - misOutputWidth) / 2},${yMin + 30 - paddingBottom})\">`;
        svgFrag += `\n<rect x=\"${-marginX}\" y=\"${paddingBottom - 30}\" width=\"${misOutputWidth + 2 * marginX}\" height=\"${30 + marginX + paddingBottom}\" fill=\"white\" />`
        for (let p of Elements.misOutput.children) {
            svgFrag += "\n" + p.outerHTML.replaceAll(/\n\s*/g, "\n");
        }
        svgFrag += "\n</g>";
    } else if (Elements.useMISSelect.value == "below") {
        svgFrag += `\n<g transform=\"translate(${(xMin + xMax - misOutputWidth) / 2},${yMax - paddingBottom})\">`;
        svgFrag += `\n<rect x=\"${-marginX}\" y=\"${paddingBottom - marginX - 30}\" width=\"${misOutputWidth + 2 * marginX}\" height=\"${30 + marginX + paddingBottom}\" fill=\"white\" />`
        for (let p of Elements.misOutput.children) {
            svgFrag += "\n" + p.outerHTML.replaceAll(/\n\s*/g, "\n");
        }
        svgFrag += "\n</g>";
    }
    svgFrag += "\n</svg>";
    Elements.exportLink.setAttribute("download", "molecule.svg");
    Elements.exportLink.href = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svgFrag);
    Elements.exportLink.click();
}

function exportImagePNG() {
    if ((Elements.atomError.hasError || Elements.bondError.hasError) && !(Elements.atomError.soft || Elements.bondError.soft)) {
        return;
    }
    let misOutputWidth = 0;
    if (Globals.misDisplayed) {
        let misTransform = Elements.misOutput.getAttribute("transform");
        Elements.misOutput.removeAttribute("transform");
        let bounds = Elements.misOutput.getBoundingClientRect();
        misOutputWidth = bounds.width;
        Elements.misOutput.setAttribute("transform", misTransform);
    }
    let { xMin, yMin, xMax, yMax } = getAtomBoundingBox(true);
    const marginX = 2;
    const marginY = 10;
    const paddingBottom = 4;
    if (Elements.useMISSelect.value == "above") {
        [xMin, xMax] = [Math.min(xMin, (xMin + xMax - misOutputWidth) / 2 - marginX), Math.max(xMax, (xMin + xMax + misOutputWidth) / 2 + marginX)];
        yMin -= 30 + marginY;
    } else if (Elements.useMISSelect.value == "below") {
        [xMin, xMax] = [Math.min(xMin, (xMin + xMax - misOutputWidth) / 2 - marginX), Math.max(xMax, (xMin + xMax + misOutputWidth) / 2 + marginX)];
        yMax += 30 + marginY;
    }
    Elements.canvasSrc.setAttribute("viewBox", `0 0 ${xMax - xMin} ${yMax - yMin}`);
    Elements.canvasSrc.setAttribute("width", xMax - xMin);
    Elements.canvasSrc.innerHTML = "";
    let resolutionScale = Number.parseFloat(Elements.pngScaleInput.value);
    if (Number.isNaN(resolutionScale) || resolutionScale <= 0) {
        resolutionScale = 1;
        Elements.pngScaleInput.value = "1";
    }
    Elements.canvas.width = Math.ceil(resolutionScale * (xMax - xMin));
    Elements.canvas.height = Math.ceil(resolutionScale * (yMax - yMin));
    // src setup
    function cloneAndFlatten(root, transform) {
        for (let c of root.children) {
            let t = (transform + " " + (c.getAttribute("transform") ?? "")).trimEnd();
            if (c.tagName == "g") {
                cloneAndFlatten(c, t);
                continue;
            }
            let cClone = c.cloneNode();
            cClone.setAttribute("transform", t);
            Elements.canvasSrc.appendChild(cClone);
        }
    }

    if (Globals.ghosts) {
        let originCircle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
        originCircle.setAttribute("r", "40");
        originCircle.setAttribute("fill", "none");
        originCircle.setAttribute("stroke", "#ddd");
        originCircle.setAttribute("stroke-width", "3");
        originCircle.setAttribute("transform", `translate(${-xMin}, ${-yMin})`);
        Elements.canvasSrc.appendChild(originCircle);
        let repeatCircle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
        repeatCircle.setAttribute("r", "40");
        repeatCircle.setAttribute("fill", "none");
        repeatCircle.setAttribute("stroke", "#ddd");
        repeatCircle.setAttribute("stroke-width", "3");
        let [x, y] = Globals.repeatOffset.toXY();
        repeatCircle.setAttribute("transform", `translate(${x - xMin}, ${y - yMin})`);
        Elements.canvasSrc.appendChild(repeatCircle);
    }

    for (let i = 0; i < Globals.atomList.length; i++) {
        if (Globals.ghosts && i == Globals.repeatAtomIndex) {
            continue;
        }
        let atom = Globals.atomList[i];
        let ref = Elements.atomCollage.querySelector(`:scope #OMA_A_${atom.atomType}`);
        if (!ref) {
            continue;
        }

        let [x, y] = atom.pos.toXY();
        x -= xMin + 30;
        y -= yMin + 30;
        cloneAndFlatten(ref, `translate(${x}, ${y})`);
    }
    if (Globals.ghosts) {
        let ref = Elements.atomCollage.querySelector(":scope #OMA_A_repeat__opus_magnum");
        for (let hex of getRepeatAtomPositions()) {
            let [x, y] = hex.toXY();
            x -= xMin + 30;
            y -= yMin + 30;
            cloneAndFlatten(ref, `translate(${x}, ${y})`);
        }
    }
    for (let bond of Globals.bondList) {
        let ref = Elements.bondCollage.querySelector(`:scope #${bond.bondType}_bond`);
        if (!ref) {
            continue;
        }
        let [x1, y1] = bond.start.toXY();
        let [x2, y2] = bond.end.toXY();

        let angle = 180 * (Math.atan2(y2 - y1, x2 - x1) / Math.PI);

        x1 -= xMin;
        y1 -= yMin;
        x2 -= xMin;
        y2 -= yMin

        cloneAndFlatten(ref, `translate(${(x1 + x2) / 2}, ${(y1 + y2) / 2}) rotate(${angle}) translate(-12, -5)`);
    }
    if (Elements.useMISSelect.value == "above") {
        let dx = (xMax - xMin - misOutputWidth) / 2;
        let dy = 30 - paddingBottom;
        let rect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
        Elements.canvasSrc.appendChild(rect);
        rect.setAttribute("x", dx - marginX);
        rect.setAttribute("width", misOutputWidth + 2 * marginX);
        rect.setAttribute("height", 30 + marginX + paddingBottom);
        rect.setAttribute("fill", "white");
        for (let p of Elements.misOutput.children) {
            if (p.tagName == "use") {
                let ref = document.querySelector(p.getAttribute("href"));
                if (!ref) {
                    continue;
                }
                cloneAndFlatten(ref, `translate(${dx}, ${dy}) ` + p.getAttribute("transform"));
            } else if (p.tagName == "text") {
                let c = p.cloneNode(true);
                Elements.canvasSrc.appendChild(c);
                c.setAttribute("x", Number.parseFloat(p.getAttribute("x") ?? "0") + dx);
                c.setAttribute("y", Number.parseFloat(p.getAttribute("y") ?? "0") + dy);
            }
        }
    } else if (Elements.useMISSelect.value == "below") {
        let dx = (xMax - xMin - misOutputWidth) / 2
        let dy = yMax - yMin - paddingBottom;
        let rect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
        Elements.canvasSrc.appendChild(rect);
        rect.setAttribute("x", dx - marginX);
        rect.setAttribute("y", yMax - yMin - marginX - 30)
        rect.setAttribute("width", misOutputWidth + 2 * marginX);
        rect.setAttribute("height", 30 + marginX + paddingBottom);
        rect.setAttribute("fill", "white");
        for (let p of Elements.misOutput.children) {
            if (p.tagName == "use") {
                let ref = document.querySelector(p.getAttribute("href"));
                if (!ref) {
                    continue;
                }
                cloneAndFlatten(ref, `translate(${dx}, ${dy}) ` + p.getAttribute("transform"));
            } else if (p.tagName == "text") {
                let c = p.cloneNode(true);
                Elements.canvasSrc.appendChild(c);
                c.setAttribute("x", Number.parseFloat(p.getAttribute("x") ?? "0") + dx);
                c.setAttribute("y", Number.parseFloat(p.getAttribute("y") ?? "0") + dy);
            }
        }
    }
    // canvas copying
    let ctx = Elements.canvas.getContext("2d");
    ctx.resetTransform();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    outer: for (let action of Elements.canvasSrc.children) {
        ctx.restore()
        ctx.setTransform(resolutionScale, 0, 0, resolutionScale, 0, 0);
        let mat = action.getCTM();
        ctx.transform(mat.a, mat.b, mat.c, mat.d, mat.e, mat.f);
        let path = new Path2D();
        switch (action.tagName) {
            case "circle":
                {
                    let cx = Number.parseFloat(action.getAttribute("cx") ?? "0");
                    let cy = Number.parseFloat(action.getAttribute("cy") ?? "0");
                    let r = Number.parseFloat(action.getAttribute("r") ?? "0");
                    path.arc(cx, cy, r, 0, 2 * Math.PI);
                }
                break;
            case "line":
                {
                    let x1 = Number.parseFloat(action.getAttribute("x1") ?? "0");
                    let y1 = Number.parseFloat(action.getAttribute("y1") ?? "0");
                    let x2 = Number.parseFloat(action.getAttribute("x2") ?? "0");
                    let y2 = Number.parseFloat(action.getAttribute("y2") ?? "0");
                    path.moveTo(x1, y1);
                    path.lineTo(x2, y2);
                }
                break;
            case "path":
                {
                    let d = action.getAttribute("d") ?? "";
                    path = new Path2D(d);
                }
                break;
            case "rect":
                {
                    let x = Number.parseFloat(action.getAttribute("x") ?? "0");
                    let y = Number.parseFloat(action.getAttribute("y") ?? "0");
                    let w = Number.parseFloat(action.getAttribute("width") ?? "0");
                    let h = Number.parseFloat(action.getAttribute("height") ?? "0");
                    path.rect(x, y, w, h);
                }
                break;
            case "text":
                {
                    let x = Number.parseFloat(action.getAttribute("x") ?? "0");
                    let y = Number.parseFloat(action.getAttribute("y") ?? "0");
                    ctx.fillStyle = "black";
                    ctx.font = "20px serif";
                    ctx.fillText(action.textContent, x, y);
                }
                continue outer;
            default:
                console.log(`unknown tag: "${action.tagName}", skipping!`);
                continue outer;
        }
        let fill = action.getAttribute("fill") ?? "black";
        if (fill != "none") {
            ctx.fillStyle = fill;
            ctx.fill(path);
        }
        let stroke = action.getAttribute("stroke") ?? "none";
        if (stroke != "none") {
            ctx.strokeStyle = stroke;
            ctx.lineCap = action.getAttribute("stroke-linecap") ?? "butt";
            ctx.lineWidth = Number.parseFloat(action.getAttribute("stroke-width") ?? "1");
            ctx.globalAlpha = Number.parseFloat(action.getAttribute("stroke-opacity") ?? "1");
            ctx.stroke(path);
        }
    }

    Elements.canvas.toBlob((blob) => {
        if (Globals.canvasBlobURL) {
            URL.revokeObjectURL(Globals.canvasBlobURL);
        }
        if (!blob) {
            return;
        }
        Globals.canvasBlobURL = URL.createObjectURL(blob);
        Elements.exportLink.setAttribute("download", "molecule.png");
        Elements.exportLink.href = Globals.canvasBlobURL;
        Elements.exportLink.click();
    });
}