/**
 Copyright (c) 2014 BrightPoint Consulting, Inc.

 Permission is hereby granted, free of charge, to any person
 obtaining a copy of this software and associated documentation
 files (the "Software"), to deal in the Software without
 restriction, including without limitation the rights to use,
 copy, modify, merge, publish, distribute, sublicense, and/or sell
 copies of the Software, and to permit persons to whom the
 Software is furnished to do so, subject to the following
 conditions:

 The above copyright notice and this permission notice shall be
 included in all copies or substantial portions of the Software.

 THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
 EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES
 OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
 NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT
 HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY,
 WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING
 FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR
 OTHER DEALINGS IN THE SOFTWARE.
 */
console.log("RADIAL PROGRESS - CIRCLES ONLY");

function radialProgress(parent, width, height, colors, image, labelOK) {
  var colors = colors;
  var _duration = 1000,
    _selection,
    _margin = { top: 10, right: 10, bottom: 10, left: 10 },
    __width = width,
    __height = height,
    // Diâmetro volta a ocupar o espaço total (sem viga)
    _diameter = Math.min(width, height),
    _label = "",
    _label2 = "",
    _fontSize = 8;

  var _value = 0,
    _value2 = 0,
    _minValue = 0,
    _maxValue = 100,
    _maxValue2 = 100;

  var _currentArc = 0,
    _currentArc2 = 0;

  var _arc = d3.svg.arc().startAngle(0);
  var _arc2 = d3.svg.arc().startAngle(0);

  _selection = d3.select(parent);

  function component() {
    _selection.each(function(data) {
      measure();

      var svg = d3.select(this).selectAll("svg").data([data]);
      var enter = svg.enter().append("svg").attr("class", "radial-svg").append("g");
      
      // Camadas simplificadas (sem viga e sem chão)
      if (svg.select(".bg-layer").empty()) {
          enter.append("g").attr("class", "bg-layer");
          enter.append("g").attr("class", "arcs-layer");
          enter.append("g").attr("class", "labels-layer");
      }

      svg.attr("width", __width).attr("height", __height);
      
      var mainG = svg.select("g").attr("transform", "translate(" + _margin.left + "," + _margin.top + ")");

      // --- CAMADA 1: FUNDOS CINZAS ---
      var bg = mainG.select(".bg-layer").selectAll("path").data([0, 1]);
      bg.enter().append("path").attr("transform", "translate(" + _width / 2 + "," + _width / 2 + ")");
      
      bg.attr("d", function(d) {
          if(d === 0) {
              return d3.svg.arc().innerRadius(_width / 2 * 0.82).outerRadius(_width / 2).startAngle(0).endAngle(2 * Math.PI)();
          } else {
              return d3.svg.arc().innerRadius(_width / 2 * 0.64).outerRadius(_width / 2 * 0.82).startAngle(0).endAngle(2 * Math.PI)();
          }
      })
      .attr("fill", function(d) { return d === 0 ? "#eeeeee" : "#f5f5f5"; });

      // --- CAMADA 2: ARCOS COLORIDOS ---
      var arcs = mainG.select(".arcs-layer");
      if (arcs.selectAll(".arc1").empty()) {
          arcs.append("path").attr("class", "arc1").attr("fill", colors[0]).attr("transform", "translate(" + _width / 2 + "," + _width / 2 + ")");
          arcs.append("path").attr("class", "arc2").attr("fill", colors[1]).attr("transform", "translate(" + _width / 2 + "," + _width / 2 + ")");
      }

      // --- CAMADA 3: LABELS ---
      var labels = mainG.select(".labels-layer");
      labels.selectAll("text").remove();

      if(labelOK[0]){ 
        labels.append("text")
          .attr("y", _width / 2.2).attr("x", _width / 2)
          .attr("fill", colors[0]).attr("text-anchor", "middle")
          .style("font-weight", "bold").style("font-size", (_width * 0.12) + "px")
          .text(_label);
      }

      if (_value2 != 0 && labelOK[1]) {
        labels.append("text")
          .attr("y", _width / 1.7).attr("x", _width / 2)
          .attr("fill", colors[1]).attr("text-anchor", "middle")
          .style("font-size", (_width * 0.10) + "px")
          .text(_label2);
      }

      // Animações
      var ratio1 = (_value - _minValue) / (_maxValue - _minValue);
      var endAngle1 = Math.min(Math.PI * 2 * ratio1, Math.PI * 2);
      mainG.select(".arc1").transition().duration(_duration).attrTween("d", function() {
        var i = d3.interpolate(_currentArc, endAngle1);
        return function(t) { _currentArc = i(t); return _arc.endAngle(_currentArc)(); };
      });

      if (_value2 !== 0) {
        var ratio2 = (_value2 - _minValue) / (_maxValue2 - _minValue);
        var endAngle2 = Math.min(Math.PI * 2 * ratio2, Math.PI * 2);
        mainG.select(".arc2").transition().duration(_duration).attrTween("d", function() {
          var i = d3.interpolate(_currentArc2, endAngle2);
          return function(t) { _currentArc2 = i(t); return _arc2.endAngle(_currentArc2)(); };
        });
      }
    });
  }

  function measure() {
    _width = _diameter - _margin.right - _margin.left;
    _height = _width;
    _arc.outerRadius(_width / 2).innerRadius(_width / 2 * 0.82);
    _arc2.outerRadius(_width / 2 * 0.82).innerRadius(_width / 2 * 0.64);
  }

  component.render = function() { component(); return component; }
  component.value = function(_) { _value = _; return component; }
  component.value2 = function(_) { _value2 = _; return component; }
  component.maxValue = function(_) { _maxValue = _; return component; };
  component.maxValue2 = function(_) { _maxValue2 = _; return component; };
  component.label = function(_) { _label = _; return component; };
  component.label2 = function(_) { _label2 = _; return component; };

  return component;
}
